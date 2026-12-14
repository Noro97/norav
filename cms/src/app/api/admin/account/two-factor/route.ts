import { z } from 'zod'
import { requireUser, clientIp } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { conflict, fail, invalid, ok } from '@/lib/http'
import { checkCurrentPassword, MAX_PASSWORD_LENGTH, passwordRefusal } from '@/lib/account'
import { ACCOUNT_WIDE, clearFailedLogins, codeThrottleKey, reserveAttempt } from '@/lib/session'
import {
  beginEnrolment,
  cancelEnrolment,
  confirmEnrolment,
  disableTwoFactor,
  isTwoFactorOn,
  regenerateRecoveryCodes,
  verifySecondFactor,
} from '@/lib/two-factor'
import { KEY_VARIABLE } from '@/lib/secret-box'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const password = z.string().min(1, 'Type your current password.').max(MAX_PASSWORD_LENGTH)
const code = z.string().trim().min(1, 'Type the code from your app.').max(12)
const secondFactor = { code: code.optional(), recoveryCode: z.string().trim().max(40).optional() }

const bodySchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('begin'), password }),
  z.strictObject({ action: z.literal('confirm'), code }),
  z.strictObject({ action: z.literal('cancel') }),
  z.strictObject({ action: z.literal('disable'), password, ...secondFactor }),
  z.strictObject({ action: z.literal('recovery-codes'), password, ...secondFactor }),
])

const NO_KEY = () =>
  fail(503, {
    code: 'no_key',
    message: `Two-factor sign-in needs ${KEY_VARIABLE} in the server’s environment, and it isn’t set or isn’t 32 bytes.`,
  })

/**
 * A code from the app or a recovery code, for the actions that would let
 * whoever holds the password get past two-factor: turning it off and new
 * recovery codes. Counted against the same limit as codes at sign-in.
 */
async function checkSecondFactor(
  userId: string,
  given: { code?: string; recoveryCode?: string },
): Promise<{ ok: true; method: 'totp' | 'recovery' } | { ok: false; response: Response }> {
  const throttleKey = codeThrottleKey(userId)
  if (!(await reserveAttempt(throttleKey, ACCOUNT_WIDE))) {
    return { ok: false, response: fail(429, { code: 'too_many_attempts', message: 'Too many wrong codes. Try again in 15 minutes.' }) }
  }
  const factor = await verifySecondFactor(userId, given.recoveryCode ? { recoveryCode: given.recoveryCode } : { code: given.code ?? '' })
  if (!factor.ok) {
    if (factor.reason === 'no_key') return { ok: false, response: NO_KEY() }
    const field = given.recoveryCode ? 'recoveryCode' : 'code'
    return {
      ok: false,
      response: fail(422, { code: 'wrong_code', message: 'That code doesn’t work.', fields: [{ path: field, message: 'That code doesn’t work.' }] }),
    }
  }
  await clearFailedLogins(throttleKey, ACCOUNT_WIDE)
  return { ok: true, method: factor.method }
}

/**
 * Two-factor sign-in, one action per request. Starting, turning off and new
 * recovery codes ask for the current password, so a session left open
 * somewhere can't lock the owner out of their own account; turning off and
 * new recovery codes ask for a code as well.
 */
export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }
  const body = parsed.data
  const user = auth.user
  const ip = clientIp(request)

  if (body.action === 'cancel') {
    await cancelEnrolment(user.id)
    return ok({ cancelled: true })
  }

  if (body.action === 'confirm') {
    const result = await confirmEnrolment(user.id, body.code)
    if ('error' in result) {
      if (result.error === 'no_key') return NO_KEY()
      if (result.error === 'wrong_code') {
        return fail(422, {
          code: 'wrong_code',
          message: 'That code doesn’t match. Check the time on your phone, and type the newest code.',
          fields: [{ path: 'code', message: 'That code doesn’t match.' }],
        })
      }
      return conflict(result.error === 'already_on' ? 'Two-factor sign-in is already on.' : 'Start again: no setup is waiting.')
    }
    await audit({ actorId: user.id, action: 'auth.2fa.enable', ip })
    return ok({ recoveryCodes: result.recoveryCodes })
  }

  const check = await checkCurrentPassword(user.id, body.password)
  if (check !== 'ok') {
    await audit({ actorId: user.id, action: 'auth.password.failed', ip, diff: { for: `2fa.${body.action}` } })
    return passwordRefusal(check, 'password')
  }

  if (body.action === 'begin') {
    const result = await beginEnrolment(user)
    if ('error' in result) return result.error === 'no_key' ? NO_KEY() : conflict('Two-factor sign-in is already on.')
    return ok(result)
  }

  if (!(await isTwoFactorOn(user.id))) {
    return conflict(
      body.action === 'disable'
        ? 'Two-factor sign-in is already off.'
        : 'Two-factor sign-in is off, so there are no recovery codes to replace.',
    )
  }
  const factor = await checkSecondFactor(user.id, body)
  if (!factor.ok) return factor.response

  if (body.action === 'recovery-codes') {
    const codes = await regenerateRecoveryCodes(user.id)
    if (!codes) return conflict('Two-factor sign-in is off, so there are no recovery codes to replace.')
    await audit({ actorId: user.id, action: 'auth.2fa.recovery-codes', ip, diff: { method: factor.method } })
    return ok({ recoveryCodes: codes })
  }

  await disableTwoFactor(user.id)
  await audit({ actorId: user.id, action: 'auth.2fa.disable', ip, diff: { method: factor.method } })
  return ok({ disabled: true })
}

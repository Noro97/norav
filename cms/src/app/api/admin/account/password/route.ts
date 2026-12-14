import { z } from 'zod'
import { requireUser, clientIp } from '@/lib/auth'
import { audit } from '@/lib/audit'
import { invalid, ok } from '@/lib/http'
import {
  changePassword,
  checkCurrentPassword,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  passwordRefusal,
} from '@/lib/account'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z
  .strictObject({
    currentPassword: z.string().min(1, 'Type your current password.').max(MAX_PASSWORD_LENGTH),
    newPassword: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
      .max(MAX_PASSWORD_LENGTH),
  })
  .refine((body) => body.newPassword !== body.currentPassword, {
    path: ['newPassword'],
    message: 'The new password is the same as the current one.',
  })

/** A new password, given the current one. Every other session is signed out. */
export async function POST(request: Request) {
  const auth = await requireUser(request)
  if ('response' in auth) return auth.response

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))
  }

  const ip = clientIp(request)
  const check = await checkCurrentPassword(auth.user.id, parsed.data.currentPassword)
  if (check !== 'ok') {
    await audit({ actorId: auth.user.id, action: 'auth.password.failed', ip })
    return passwordRefusal(check)
  }

  const signedOut = await changePassword(auth.user.id, auth.sessionId, parsed.data.newPassword)
  await audit({ actorId: auth.user.id, action: 'auth.password.change', ip, diff: { signedOut } })
  return ok({ signedOut })
}

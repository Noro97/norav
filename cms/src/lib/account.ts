import { query, queryOne } from './db'
import { fail } from './http'
import { hashPassword, verifyPassword } from './password'
import { MIN_PASSWORD_LENGTH } from './password-prompt'
import { ACCOUNT_WIDE, clearFailedLogins, passwordThrottleKey, reserveAttempt, revokeOtherSessions } from './session'

/**
 * The account screen's checks: the current password asked again before
 * anything that would lock the owner out if someone else did it from a
 * session left open, and the password change itself.
 */

export { MIN_PASSWORD_LENGTH }
export const MAX_PASSWORD_LENGTH = 1024

export type PasswordCheck = 'ok' | 'wrong' | 'throttled'

/** Wrong guesses count per account, as codes do, so a stolen session can't try passwords freely. */
export async function checkCurrentPassword(userId: string, password: string): Promise<PasswordCheck> {
  const key = passwordThrottleKey(userId)
  if (!(await reserveAttempt(key, ACCOUNT_WIDE))) return 'throttled'
  const row = await queryOne<{ password_hash: string }>(`select password_hash from admin_users where id = $1`, [userId])
  if (row && (await verifyPassword(password, row.password_hash))) {
    await clearFailedLogins(key, ACCOUNT_WIDE)
    return 'ok'
  }
  return 'wrong'
}

/** The answer for a check that didn't pass, with the field it belongs to. */
export function passwordRefusal(check: Exclude<PasswordCheck, 'ok'>, field = 'currentPassword') {
  return check === 'throttled'
    ? fail(429, { code: 'too_many_attempts', message: 'Too many wrong passwords. Try again in 15 minutes.' })
    : fail(403, {
        code: 'wrong_password',
        message: 'That isn’t your current password.',
        fields: [{ path: field, message: 'That isn’t your current password.' }],
      })
}

/**
 * Sets a new password and signs out every session but the one that asked,
 * along with any sign-in waiting for its code. Returns how many sessions ended.
 */
export async function changePassword(userId: string, keepSession: string, next: string): Promise<number> {
  await query(`update admin_users set password_hash = $2 where id = $1`, [userId, await hashPassword(next)])
  await query(`delete from login_challenges where user_id = $1`, [userId])
  return revokeOtherSessions(userId, keepSession)
}

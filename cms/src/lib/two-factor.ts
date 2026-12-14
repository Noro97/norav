import { query, queryOne, withTransaction, type Queries } from './db'
import { generateRecoveryCodes, hashRecoveryCode, normalizeRecoveryCode, RECOVERY_CODE_COUNT } from './recovery-codes'
import { encryptionKey, encryptionKeyProblem, open, seal, usingEmbeddedKey, type KeyProblem } from './secret-box'
import { base32Decode, generateTotpSecret, otpauthUri, verifyTotp } from './totp'

/**
 * Two-factor sign-in for one account: enrol, confirm, check a code at
 * sign-in, turn off, and replace the recovery codes.
 *
 * Enrolment keeps the new secret in `totp_secret` with `totp_enabled_at`
 * still null, so a half-finished enrolment changes nothing about signing in.
 */

export const ISSUER = 'norav CMS'

export interface TwoFactorStatus {
  enabled: boolean
  enabledAt: string | null
  /** A secret waits for its first code. */
  pending: boolean
  recoveryCodesLeft: number
  /** Why enrolment can't start here, or null when it can. */
  keyProblem: KeyProblem | null
  /** The embedded database's fixed key: codes here are for trying it out. */
  embeddedKey: boolean
}

export async function twoFactorStatus(userId: string): Promise<TwoFactorStatus> {
  const row = await queryOne<{ enabled_at: string | null; has_secret: boolean; left: number }>(
    `select u.totp_enabled_at as enabled_at, u.totp_secret is not null as has_secret,
            (select count(*)::int from recovery_codes r where r.user_id = u.id and r.used_at is null) as left
       from admin_users u where u.id = $1`,
    [userId],
  )
  return {
    enabled: Boolean(row?.enabled_at),
    enabledAt: row?.enabled_at ?? null,
    pending: Boolean(row && !row.enabled_at && row.has_secret),
    recoveryCodesLeft: row?.left ?? 0,
    keyProblem: encryptionKeyProblem(),
    embeddedKey: usingEmbeddedKey(),
  }
}

export async function isTwoFactorOn(userId: string): Promise<boolean> {
  const row = await queryOne<{ on: boolean }>(`select totp_enabled_at is not null as on from admin_users where id = $1`, [userId])
  return Boolean(row?.on)
}

export type Enrolment = { secret: string; uri: string } | { error: 'no_key' | 'already_on' }

/** A new secret for the person to add to their app. Starting again replaces an unconfirmed one. */
export async function beginEnrolment(user: { id: string; email: string }): Promise<Enrolment> {
  const key = encryptionKey()
  if (!key) return { error: 'no_key' }
  const secret = generateTotpSecret()
  const row = await queryOne<{ id: string }>(
    `update admin_users set totp_secret = $2, totp_last_step = null
      where id = $1 and totp_enabled_at is null
      returning id`,
    [user.id, seal(secret, key, user.id)],
  )
  if (!row) return { error: 'already_on' }
  return { secret, uri: otpauthUri({ secret, account: user.email, issuer: ISSUER }) }
}

type SecretRow = { totp_secret: string | null; totp_last_step: string | null; totp_enabled_at: string | null }

/** The step a code belongs to, if it's right and newer than the last one taken. */
function matchCode(userId: string, row: SecretRow, code: string, now: number): number | null | 'no_key' {
  const key = encryptionKey()
  if (!key) return 'no_key'
  if (!row.totp_secret) return null
  let secret: string
  try {
    secret = open(row.totp_secret, key, userId)
  } catch {
    // A key that changed since enrolment opens nothing: say so rather than "wrong code".
    return 'no_key'
  }
  const lastStep = row.totp_last_step === null ? null : Number(row.totp_last_step)
  return verifyTotp(base32Decode(secret), code, { timeMs: now, afterStep: lastStep })
}

/** Takes the step, unless a request with the same code got there first. */
async function takeStep(db: Queries, userId: string, step: number): Promise<boolean> {
  const row = await db.queryOne<{ id: string }>(
    `update admin_users set totp_last_step = $2
      where id = $1 and (totp_last_step is null or totp_last_step < $2)
      returning id`,
    [userId, step],
  )
  return Boolean(row)
}

async function replaceCodes(db: Queries, userId: string): Promise<string[]> {
  const codes = generateRecoveryCodes(RECOVERY_CODE_COUNT)
  await db.query(`delete from recovery_codes where user_id = $1`, [userId])
  for (const code of codes) {
    await db.query(`insert into recovery_codes (user_id, code_hash) values ($1, $2)`, [
      userId,
      hashRecoveryCode(normalizeRecoveryCode(code)!),
    ])
  }
  return codes
}

export type Confirmation = { recoveryCodes: string[] } | { error: 'not_started' | 'already_on' | 'wrong_code' | 'no_key' }

/** One right code turns two-factor sign-in on, and the recovery codes are made, to be shown once. */
export async function confirmEnrolment(userId: string, code: string, now = Date.now()): Promise<Confirmation> {
  return withTransaction(async (tx) => {
    const row = await tx.queryOne<SecretRow>(
      `select totp_secret, totp_last_step, totp_enabled_at from admin_users where id = $1 for update`,
      [userId],
    )
    if (!row?.totp_secret) return { error: 'not_started' as const }
    if (row.totp_enabled_at) return { error: 'already_on' as const }
    const step = matchCode(userId, row, code, now)
    if (step === 'no_key') return { error: 'no_key' as const }
    if (step === null || !(await takeStep(tx, userId, step))) return { error: 'wrong_code' as const }
    await tx.query(`update admin_users set totp_enabled_at = now() where id = $1`, [userId])
    return { recoveryCodes: await replaceCodes(tx, userId) }
  })
}

export type SecondFactor =
  | { ok: true; method: 'totp' }
  | { ok: true; method: 'recovery'; remaining: number }
  | { ok: false; reason: 'wrong' | 'no_key' }

/**
 * Checks a code from the app or a recovery code. A recovery code is spent by
 * the same statement that finds it, so two requests can't both use it.
 */
export async function verifySecondFactor(
  userId: string,
  input: { code?: string; recoveryCode?: string },
  now = Date.now(),
): Promise<SecondFactor> {
  if (input.recoveryCode !== undefined) {
    const normalized = normalizeRecoveryCode(input.recoveryCode)
    if (!normalized) return { ok: false, reason: 'wrong' }
    const spent = await queryOne<{ id: string }>(
      `update recovery_codes set used_at = now()
        where user_id = $1 and code_hash = $2 and used_at is null
        returning id`,
      [userId, hashRecoveryCode(normalized)],
    )
    if (!spent) return { ok: false, reason: 'wrong' }
    const left = await queryOne<{ n: number }>(
      `select count(*)::int as n from recovery_codes where user_id = $1 and used_at is null`,
      [userId],
    )
    return { ok: true, method: 'recovery', remaining: left?.n ?? 0 }
  }

  const row = await queryOne<SecretRow>(
    `select totp_secret, totp_last_step, totp_enabled_at from admin_users where id = $1`,
    [userId],
  )
  if (!row?.totp_enabled_at) return { ok: false, reason: 'wrong' }
  const step = matchCode(userId, row, input.code ?? '', now)
  if (step === 'no_key') return { ok: false, reason: 'no_key' }
  if (step === null || !(await takeStep({ query, queryOne }, userId, step))) return { ok: false, reason: 'wrong' }
  return { ok: true, method: 'totp' }
}

/** Turns two-factor sign-in off: the secret, the last step and every recovery code go. */
export async function disableTwoFactor(userId: string): Promise<void> {
  await withTransaction(async (tx) => {
    await tx.query(
      `update admin_users set totp_secret = null, totp_enabled_at = null, totp_last_step = null where id = $1`,
      [userId],
    )
    await tx.query(`delete from recovery_codes where user_id = $1`, [userId])
  })
}

/** Ten new recovery codes; the old ones stop working. Null when two-factor sign-in is off. */
export async function regenerateRecoveryCodes(userId: string): Promise<string[] | null> {
  return withTransaction(async (tx) => {
    const row = await tx.queryOne<{ on: boolean }>(
      `select totp_enabled_at is not null as on from admin_users where id = $1 for update`,
      [userId],
    )
    if (!row?.on) return null
    return replaceCodes(tx, userId)
  })
}

/** Drops an enrolment that was never confirmed. Nothing about signing in changes. */
export async function cancelEnrolment(userId: string): Promise<void> {
  await query(`update admin_users set totp_secret = null, totp_last_step = null where id = $1 and totp_enabled_at is null`, [userId])
}

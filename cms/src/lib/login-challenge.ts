import { randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { query, queryOne } from './db'
import { cookieOptions, digest, type SessionMeta } from './session'

/**
 * Between a right password and a right code. The password step leaves a
 * cookie naming a challenge; the code step needs it, so a code alone signs no
 * one in, and a challenge dies after a few minutes or a few wrong codes, after
 * which the password is asked again.
 */
const CHALLENGE_COOKIE = 'norav_cms_challenge'
/** Only the routes that sign in read it. */
const CHALLENGE_PATH = '/api/auth'
export const CHALLENGE_MINUTES = 5
export const CHALLENGE_ATTEMPTS = 5

export interface Challenge extends SessionMeta {
  tokenHash: string
  userId: string
  attempts: number
}

export async function openChallenge(userId: string, meta: SessionMeta): Promise<void> {
  const token = randomBytes(32).toString('base64url')
  const expires = new Date(Date.now() + CHALLENGE_MINUTES * 60 * 1000)
  // One at a time per person; expired ones of anyone's go with it.
  await query(`delete from login_challenges where user_id = $1 or expires_at <= now()`, [userId])
  await query(
    `insert into login_challenges (token_hash, user_id, ip, user_agent, location, expires_at)
     values ($1, $2, $3, $4, $5, $6)`,
    [digest(token), userId, meta.ip || null, meta.userAgent || null, meta.location || null, expires.toISOString()],
  )
  const store = await cookies()
  store.set(CHALLENGE_COOKIE, token, cookieOptions(expires, CHALLENGE_PATH))
}

/**
 * The cookie's challenge, with this attempt already counted against it. Null
 * when there is none, it expired, or its attempts are spent. Counting in the
 * same statement that reads it keeps parallel guesses within the limit.
 */
export async function takeChallengeAttempt(): Promise<Challenge | null> {
  const store = await cookies()
  const token = store.get(CHALLENGE_COOKIE)?.value
  if (!token) return null
  const row = await queryOne<Challenge>(
    `update login_challenges set attempts = attempts + 1
      where token_hash = $1 and expires_at > now() and attempts < $2
      returning token_hash as "tokenHash", user_id as "userId", host(ip) as ip, user_agent as "userAgent",
                location, attempts`,
    [digest(token), CHALLENGE_ATTEMPTS],
  )
  return row ?? null
}

/** After a wrong code: true, and the challenge closed, when that was the last attempt it allows. */
export async function failChallenge(challenge: Challenge): Promise<boolean> {
  const spent = challenge.attempts >= CHALLENGE_ATTEMPTS
  if (spent) await closeChallenge(challenge.tokenHash)
  return spent
}

export async function closeChallenge(tokenHash: string): Promise<void> {
  await query(`delete from login_challenges where token_hash = $1`, [tokenHash])
  const store = await cookies()
  // A cookie is removed only with the path it was set with.
  store.delete({ name: CHALLENGE_COOKIE, path: CHALLENGE_PATH })
}

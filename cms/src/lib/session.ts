import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { query, queryOne } from './db'
import { dropPreviewTokens } from './preview'

const SESSION_COOKIE = 'norav_cms_session'
export const SESSION_DAYS = 30

/**
 * Writes one session may make in a window. Generous on purpose: the owner
 * saving, autosaving and uploading a folder of images stays far under it,
 * and a script stuck in a loop reaches it in seconds.
 */
export const WRITE_LIMIT = 600
export const WRITE_WINDOW_MINUTES = 10

export interface SessionUser {
  id: string
  email: string
  name: string | null
  role: 'owner' | 'editor'
}

export interface CurrentSession {
  user: SessionUser
  sessionId: string
}

export interface SessionMeta {
  ip?: string | null
  userAgent?: string | null
  location?: string | null
}

/** Only the digest is persisted, so a database dump cannot be replayed. */
export function digest(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/**
 * HttpOnly so a script on the page can't read it; Secure wherever there is
 * TLS; Strict because the admin's HTML never needs the cookie, only its own
 * requests do, so nothing from another site ever carries it.
 */
export function cookieOptions(expires: Date, path = '/') {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: process.env.NODE_ENV === 'production',
    path,
    expires,
  }
}

export async function createSession(userId: string, meta: SessionMeta = {}): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)

  const row = await queryOne<{ id: string }>(
    `insert into sessions (user_id, token_hash, expires_at, ip, user_agent, location)
     values ($1, $2, $3, $4, $5, $6)
     returning id`,
    [userId, digest(token), expiresAt.toISOString(), meta.ip || null, meta.userAgent || null, meta.location || null],
  )

  const store = await cookies()
  store.set(SESSION_COOKIE, token, cookieOptions(expiresAt))
  return row!.id
}

/** The signed-in person and which of their sessions this is, or null. */
export async function getSession(): Promise<CurrentSession | null> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (!token) return null

  const row = await queryOne<SessionUser & { session_id: string }>(
    `select u.id, u.email, u.name, u.role, s.id as session_id
       from sessions s
       join admin_users u on u.id = s.user_id
      where s.token_hash = $1
        and s.revoked_at is null
        and s.expires_at > now()
        and u.is_active`,
    [digest(token)],
  )
  if (!row) return null
  return { user: { id: row.id, email: row.email, name: row.name, role: row.role }, sessionId: row.session_id }
}

export interface WriteCount {
  allowed: boolean
  /** Seconds until the window opens again, when refused. */
  retryAfter: number
}

/**
 * Marks the session seen, and for a write counts it. One statement, so two
 * requests at once can't both read the old count. In an UPDATE every column on
 * the right is the row's old value, so the window test reads the same row
 * state in both CASEs.
 */
export async function touchSession(sessionId: string, write: boolean): Promise<WriteCount> {
  const row = await queryOne<{ writes: number; reopens_in: number | null }>(
    `update sessions set
       last_seen_at = now(),
       write_window_start = case
         when not $2 then write_window_start
         when write_window_start is null or write_window_start <= now() - make_interval(mins => $3) then now()
         else write_window_start end,
       writes = case
         when not $2 then writes
         when write_window_start is null or write_window_start <= now() - make_interval(mins => $3) then 1
         else writes + 1 end
     where id = $1
     returning writes,
       ceil(extract(epoch from (write_window_start + make_interval(mins => $3) - now())))::int as reopens_in`,
    [sessionId, write, WRITE_WINDOW_MINUTES],
  )
  if (!write || !row) return { allowed: true, retryAfter: 0 }
  return { allowed: row.writes <= WRITE_LIMIT, retryAfter: Math.max(1, row.reopens_in ?? 1) }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getSession()
  if (!session) return null
  // Cheap liveness signal for the sessions list; not on the hot path of a render.
  await touchSession(session.sessionId, false)
  return session.user
}

export async function destroySession(): Promise<void> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (token) {
    const ended = await queryOne<{ user_id: string }>(
      `update sessions set revoked_at = now() where token_hash = $1 returning user_id`,
      [digest(token)],
    )
    if (ended) await dropPreviewTokens(ended.user_id)
  }
  store.delete(SESSION_COOKIE)
}

export interface SessionSummary {
  id: string
  createdAt: string
  lastSeenAt: string
  expiresAt: string
  ip: string | null
  userAgent: string | null
  location: string | null
}

/** One person's sessions that still open the admin, the most recently used first. */
export async function listSessions(userId: string): Promise<SessionSummary[]> {
  return query<SessionSummary>(
    `select id, created_at as "createdAt", last_seen_at as "lastSeenAt", expires_at as "expiresAt",
            host(ip) as ip, user_agent as "userAgent", location
       from sessions
      where user_id = $1 and revoked_at is null and expires_at > now()
      order by last_seen_at desc, created_at desc`,
    [userId],
  )
}

/** Ends one of the person's own sessions. False when there was no such open session. */
export async function revokeSession(userId: string, sessionId: string): Promise<boolean> {
  const row = await queryOne<{ id: string }>(
    `update sessions set revoked_at = now()
      where id = $1 and user_id = $2 and revoked_at is null and expires_at > now()
      returning id`,
    [sessionId, userId],
  )
  if (row) await dropPreviewTokens(userId)
  return Boolean(row)
}

/** Ends every open session of the person's but `keep`. Returns how many. */
export async function revokeOtherSessions(userId: string, keep: string): Promise<number> {
  const rows = await query<{ id: string }>(
    `update sessions set revoked_at = now()
      where user_id = $1 and id <> $2 and revoked_at is null and expires_at > now()
      returning id`,
    [userId, keep],
  )
  await dropPreviewTokens(userId)
  return rows.length
}

export const MAX_ATTEMPTS = 5
/** Sign-ins one address may try in the same fifteen minutes, whatever emails it names. */
export const MAX_ATTEMPTS_PER_ADDRESS = 20
/** Not an email, so no account's own count is ever kept under it. */
const ANY_EMAIL = '*'

/**
 * Counts an attempt before it is checked, and says whether it is within the
 * limit: five in fifteen minutes per (identifier, ip). Counting first, in one
 * statement, means a burst of parallel guesses can't all pass a check made
 * before any of them was counted. A success clears the count.
 */
export async function reserveAttempt(identifier: string, ip: string, limit = MAX_ATTEMPTS): Promise<boolean> {
  const row = await queryOne<{ failures: number }>(
    `insert into login_attempts (identifier, ip, failures, window_start)
     values ($1, $2, 1, now())
     on conflict (identifier, ip) do update
       set failures = case
             when login_attempts.window_start < now() - interval '15 minutes' then 1
             else login_attempts.failures + 1 end,
           window_start = case
             when login_attempts.window_start < now() - interval '15 minutes' then now()
             else login_attempts.window_start end
     returning failures`,
    [identifier, ip],
  )
  return (row?.failures ?? limit + 1) <= limit
}

/**
 * An attempt to sign in, counted for its address before its email. Each check
 * of a password is slow on purpose, and each new email leaves a row, so an
 * address that goes through made-up ones is stopped before either.
 */
export async function reserveSignIn(email: string, ip: string): Promise<boolean> {
  if (!(await reserveAttempt(ANY_EMAIL, ip, MAX_ATTEMPTS_PER_ADDRESS))) return false
  await query(`delete from login_attempts where window_start < now() - interval '1 day'`)
  return reserveAttempt(email, ip)
}

export async function clearFailedLogins(identifier: string, ip: string): Promise<void> {
  await query(`delete from login_attempts where identifier = $1 and ip = $2`, [identifier, ip])
}

/**
 * Codes are throttled per account, not per address: whoever reaches the code
 * step already has the password, and could otherwise spread guesses over
 * many addresses. The address in the key is fixed for that reason.
 */
export const ACCOUNT_WIDE = '0.0.0.0'
export const codeThrottleKey = (userId: string) => `code:${userId}`
/** The current password asked again on the account screen. */
export const passwordThrottleKey = (userId: string) => `password:${userId}`

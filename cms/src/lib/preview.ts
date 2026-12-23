import { createHash, randomBytes } from 'node:crypto'
import { query, queryOne } from './db'

/**
 * Keys that let the site render what has not been published.
 *
 * Short-lived on purpose. The token travels in a link — pasted into a browser,
 * forwarded to whoever is reviewing — so the useful question is not whether it
 * will leak but how long a leaked one is worth anything. Thirty minutes is long
 * enough to look at a page and short enough that a stale link in a chat is
 * already dead. Signing out, ending a session and a new password end them all.
 *
 * The preview beside the editor holds a key of its own for as long as it is
 * open: scoped to the page it shows, ten minutes at a time, renewed while the
 * panel is open and dropped when it closes.
 */
const LIFETIME_MINUTES = 30
export const PANEL_LIFETIME_MINUTES = 10

function digest(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function expiry(minutes: number): Date {
  return new Date(Date.now() + minutes * 60 * 1000)
}

/** `scope`: the page a panel's key shows, or none for the whole draft. */
export async function createPreviewToken(userId: string, scope: string | null = null): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = expiry(scope === null ? LIFETIME_MINUTES : PANEL_LIFETIME_MINUTES)

  await query(
    `insert into preview_tokens (token_hash, created_by, expires_at, scope) values ($1, $2, $3, $4)`,
    [digest(token), userId, expiresAt.toISOString(), scope],
  )

  // Cheap sweep on the way past, so expired rows do not accumulate for want of
  // a scheduled job.
  await query(`delete from preview_tokens where expires_at < now() - interval '1 day'`)

  return { token, expiresAt }
}

/**
 * Another ten minutes for a panel's key that is still good, asked for by the
 * person who opened it. Null when it ran out or isn't theirs: the panel then
 * asks for a new one.
 */
export async function renewPreviewToken(token: string, userId: string): Promise<Date | null> {
  const expiresAt = expiry(PANEL_LIFETIME_MINUTES)
  const row = await queryOne<{ token_hash: string }>(
    `update preview_tokens set expires_at = $3
      where token_hash = $1 and created_by = $2 and scope is not null and expires_at > now()
      returning token_hash`,
    [digest(token), userId, expiresAt.toISOString()],
  )
  return row ? expiresAt : null
}

/** The panel closed: its key is worth nothing from now on. */
export async function revokePreviewToken(token: string, userId: string): Promise<void> {
  await query(`delete from preview_tokens where token_hash = $1 and created_by = $2 and scope is not null`, [digest(token), userId])
}

/** Every key the person made, whichever session made it: a key doesn't say. */
export async function dropPreviewTokens(userId: string): Promise<void> {
  await query(`delete from preview_tokens where created_by = $1`, [userId])
}

/** What a key opens: nothing, the whole draft (`scope` null), or one page's. */
export type PreviewAccess = { valid: false } | { valid: true; scope: string | null }

export async function readPreviewToken(token: string | null): Promise<PreviewAccess> {
  if (!token) return { valid: false }
  const row = await queryOne<{ scope: string | null }>(
    `select scope from preview_tokens where token_hash = $1 and expires_at > now()`,
    [digest(token)],
  )
  return row ? { valid: true, scope: row.scope } : { valid: false }
}

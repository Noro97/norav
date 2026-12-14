import { query } from './db'

/**
 * Failures a request survives, so nothing on screen says they happened. Each is
 * kept as an audit row of its own, so the dashboard can count them and the
 * audit log can show them, rather than leaving one console line on a server
 * nobody reads.
 */
export const QUIET_FAILURES = ['audit.failed', 'media.purge.failed'] as const
export type QuietFailure = (typeof QUIET_FAILURES)[number]

/** Enough to tell one failure from another. A message can quote the value that failed, which may be anything. */
const MESSAGE_LIMIT = 300

export function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  return message.length > MESSAGE_LIMIT ? `${message.slice(0, MESSAGE_LIMIT)}…` : message
}

/**
 * Keeps a quiet failure. Never throws. It writes only an action and a plain
 * detail, no actor, address or entity, so a value that made the first write
 * fail can't make this one fail too.
 */
export async function recordQuietFailure(
  action: QuietFailure,
  detail: Record<string, string | number | null>,
): Promise<void> {
  try {
    await query(`insert into audit_log (action, diff) values ($1, $2)`, [action, JSON.stringify(detail)])
  } catch (error) {
    console.error('[audit] could not record a failure either', action, detail, error)
  }
}

/**
 * Append-only trail. Never throws: an audit failure must not fail the request.
 * A write that fails is recorded as an `audit.failed` row instead.
 */
export async function audit(entry: {
  actorId?: string | null
  action: string
  entityType?: string | null
  entityId?: string | null
  diff?: unknown
  ip?: string | null
}): Promise<void> {
  try {
    await query(
      `insert into audit_log (actor_id, action, entity_type, entity_id, diff, ip)
       values ($1, $2, $3, $4, $5, $6)`,
      [
        entry.actorId ?? null,
        entry.action,
        entry.entityType ?? null,
        entry.entityId ?? null,
        entry.diff === undefined ? null : JSON.stringify(entry.diff),
        entry.ip ?? null,
      ],
    )
  } catch (error) {
    console.error('[audit] failed to record', entry.action, error)
    await recordQuietFailure('audit.failed', {
      action: entry.action,
      entityType: entry.entityType ?? null,
      entityId: entry.entityId ?? null,
      error: errorMessage(error),
    })
  }
}

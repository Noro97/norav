import { conflict } from './http'
import type { Queries } from './db'

/**
 * Anchors are unique per page by index (`blocks_anchor_key`), so a clash would
 * surface as a constraint violation: a 500 for an ordinary editorial clash.
 * This asks first, inside the caller's transaction, and returns the refusal.
 */
export async function anchorClash(
  tx: Queries,
  pageId: string,
  anchor: string,
  exceptId: string | null,
): Promise<Response | null> {
  const taken = await tx.queryOne<{ id: string }>(
    `select id from blocks
      where page_id = $1 and anchor_id = $2 and deleted_at is null
        and ($3::uuid is null or id <> $3::uuid)`,
    [pageId, anchor, exceptId],
  )
  return taken ? conflict(`That page already has a section anchored at "${anchor}". Rename one of them first.`) : null
}

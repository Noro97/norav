import type { Snapshot, SnapshotBlock } from '@norav/content-schema'
import { isSummary } from '@norav/content-schema/content-split'

/*
 * Only *types* are imported from @norav/content-schema's index here: pulling a value would
 * drag zod into the entry chunk. Its `content-split` has no zod. The baked copy itself is
 * loaded from `./baked`.
 */
export { bakedSnapshots, loadBakedSnapshot } from './baked'
export { HOME_SLUG } from './routing'

/**
 * The first block of a type, wherever it lives.
 *
 * Searching every page rather than the home page is what lets a section be
 * moved to another page in the CMS without the component that renders it
 * knowing anything about pages. It is only an answer for the types that appear
 * once — a repeatable block has to ask for itself by id, below.
 *
 * Only pages whose sections are here: the one drawn, the chrome, or every page of a
 * preview or of a newer version. Another page of the baked copy is a summary until its
 * chunk loads (src/content/baked.ts), and a summary has no section to draw.
 */
export function findBlock(snapshot: Snapshot, type: string): SnapshotBlock | undefined {
  for (const page of snapshot.pages) {
    const block = isSummary(page) ? undefined : page.blocks.find((candidate) => candidate.type === type)
    if (block) return block
  }
  return undefined
}

/**
 * One exact block, by the id the CMS gave it.
 *
 * A type stopped naming a single block once sections became repeatable: a page
 * can carry four galleries or a dozen kit sections, and looking them up by type
 * would render the first one's settings four times over. The renderer knows
 * which block it is drawing and hands the id down, so each copy reads its own
 * row.
 */
export function findBlockById(snapshot: Snapshot, id: string): SnapshotBlock | undefined {
  for (const page of snapshot.pages) {
    // A summary's sections have no id (src/content/baked.ts), so only a loaded page answers.
    const block = page.blocks.find((candidate) => candidate.id === id)
    if (block) return block
  }
  return undefined
}

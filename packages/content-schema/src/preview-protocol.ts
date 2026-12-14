import type { FormControl, FormField } from './define-block'
import type { Snapshot } from './snapshot'
import { getAtPath, setAtPath } from './paths'

/**
 * How the admin and the site talk while the site is framed beside the editor.
 *
 * The site, framed with a preview key, says `ready` to its parent, addressed to
 * the CMS's origin, so a page that frames it from anywhere else never hears it.
 * The admin answers `hello` to the frame's origin. Each side reads a message
 * only from the window and the origin it expects, and only on this channel.
 *
 * Only types and two small functions: the site's embed chunk imports this file
 * on its own, and the shared package's index brings the block registry with it.
 */
export const PREVIEW_CHANNEL = 'norav-preview'

/** One value in a section, at its path in the content or the settings. */
export interface PatchLeaf {
  path: string
  value: unknown
}

/** How many rows a list in the section holds: a row deleted in the form leaves the preview at once. */
export interface PatchRows {
  path: string
  length: number
}

/** What the form holds now for the section being edited, as values the site can draw without the server. */
export interface SectionPatch {
  id: string
  content: PatchLeaf[]
  settings: PatchLeaf[]
  rows?: Record<'content' | 'settings', PatchRows[]>
}

/** What the admin sends the framed site, without the channel each message carries. */
export type AdminMessageBody =
  | {
      type: 'hello'
      /** Each block type's name, for the label on hover. */
      labels: Record<string, string>
      /** Whether a click picks a section (the page editor) or does nothing (every other screen). */
      editable: boolean
      /** The section open in the form, or the one that lists a collection's rows. */
      selected: string | null
      scale: number
    }
  /** How far the panel shrinks the frame to fit: the outlines keep their size on screen. */
  | { type: 'scale'; scale: number }
  /** The admin's selected section, outlined and scrolled to. */
  | { type: 'select'; id: string | null }
  /** The section being typed in, or null once it matches what was saved. */
  | { type: 'patch'; patch: SectionPatch | null }
  /** A save landed: read the draft again. A new key comes along when the old one ran out. */
  | { type: 'refresh'; token?: string }

export type AdminMessage = AdminMessageBody & { channel: typeof PREVIEW_CHANNEL }

/** What the framed site sends the admin, without the channel. */
export type SiteMessageBody =
  | { type: 'ready' }
  /** A draft is on screen. */
  | { type: 'shown' }
  /** A section was clicked: the page it is on, since the chrome's sections are under every page. */
  | { type: 'pick'; id: string; page: string }
  /** The CMS would not render the draft; the last one that rendered stays on screen. */
  | { type: 'refused'; message: string; fields: { path: string; message: string }[] }

export type SiteMessage = SiteMessageBody & { channel: typeof PREVIEW_CHANNEL }

/** Whether a posted message is this protocol's: anything else on the window is ignored. */
export function isPreviewMessage(data: unknown): data is { channel: typeof PREVIEW_CHANNEL; type: string } {
  return typeof data === 'object' && data !== null && (data as { channel?: unknown }).channel === PREVIEW_CHANNEL
}

/**
 * Kinds whose saved value is what the site draws. A file, a gallery or a
 * reference is resolved by publish (sizes, addresses, the item it names), so
 * it reaches the preview with the next save, not as it is typed.
 */
const DRAWN_AS_STORED: ReadonlySet<FormControl> = new Set([
  'text',
  'textarea',
  'richText',
  'number',
  'boolean',
  'select',
  'link',
  'date',
  'color',
  'slug',
  'tags',
  'page',
])

interface Collected {
  leaves: Record<'content' | 'settings', PatchLeaf[]>
  rows: Record<'content' | 'settings', PatchRows[]>
}

function collect(fields: FormField[], values: Record<'content' | 'settings', unknown>, prefix: string, inherited: 'content' | 'settings' | null, out: Collected) {
  for (const field of fields) {
    const source = inherited ?? (field.source === 'settings' ? 'settings' : 'content')
    const path = prefix ? `${prefix}.${field.field}` : field.field
    const value = getAtPath(values[source], path)
    if (field.control === 'group') {
      collect(field.fields ?? [], values, path, source, out)
    } else if (field.control === 'repeater') {
      if (!Array.isArray(value)) continue
      out.rows[source].push({ path, length: value.length })
      value.forEach((_, index) => collect(field.fields ?? [], values, `${path}.${index}`, source, out))
    } else if (DRAWN_AS_STORED.has(field.control) && value !== undefined) {
      out.leaves[source].push({ path, value })
    }
  }
}

/**
 * Every value in a section's form the site can draw as it stands: all of them,
 * not only the edited ones, so the site needs no memory of earlier patches and
 * a save that lands between two keystrokes can't bring old text back.
 */
export function sectionPatch(id: string, form: FormField[], content: Record<string, unknown>, settings: Record<string, unknown>): SectionPatch {
  const out: Collected = { leaves: { content: [], settings: [] }, rows: { content: [], settings: [] } }
  collect(form, { content, settings }, '', null, out)
  return { id, ...out.leaves, rows: out.rows }
}

/** Whether every container on the way to a leaf is in `base`: a patch never builds a row the draft doesn't have yet. */
function reaches(base: unknown, path: string): boolean {
  let node = base
  for (const key of path.split('.').slice(0, -1)) {
    if (node === null || typeof node !== 'object') return false
    if (Array.isArray(node) && Number(key) >= node.length) return false
    node = (node as Record<string, unknown>)[key]
  }
  return node !== null && typeof node === 'object'
}

/** Lists cut to the rows the form still has; outer lists come first, so a row's own lists go with it. */
function trim(base: Record<string, unknown>, rows: PatchRows[]): Record<string, unknown> {
  return rows.reduce((next, row) => {
    const list = getAtPath(next, row.path)
    return Array.isArray(list) && list.length > row.length ? setAtPath(next, row.path, list.slice(0, row.length)) : next
  }, base)
}

function overlay(base: Record<string, unknown>, leaves: PatchLeaf[], rows: PatchRows[] = []): Record<string, unknown> {
  return leaves.reduce((next, leaf) => (reaches(next, leaf.path) ? setAtPath(next, leaf.path, leaf.value) : next), trim(base, rows))
}

/**
 * The snapshot with one section's form values laid over it. A row deleted goes
 * at once. A row added or a file changed since the snapshot was read shows once
 * the save is read back; until then the row isn't drawn half-made.
 */
export function applySectionPatch(snapshot: Snapshot, patch: SectionPatch | null): Snapshot {
  if (!patch) return snapshot
  const page = snapshot.pages.find((candidate) => candidate.blocks.some((block) => block.id === patch.id))
  if (!page) return snapshot
  return {
    ...snapshot,
    pages: snapshot.pages.map((each) =>
      each !== page
        ? each
        : {
            ...each,
            blocks: each.blocks.map((block) =>
              block.id !== patch.id
                ? block
                : {
                    ...block,
                    content: overlay(block.content, patch.content, patch.rows?.content),
                    settings: overlay(block.settings, patch.settings, patch.rows?.settings),
                  },
            ),
          },
    ),
  }
}

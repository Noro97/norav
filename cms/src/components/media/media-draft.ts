import type { MediaItem } from './use-media'
import type { Focal } from './FocalPoint'

/** What the drawer edits about a file. */
export interface MediaDraft {
  name: string
  alt: Record<string, string>
  caption: Record<string, string>
  source: string
  licence: string
  tags: string[]
  focal: Focal | null
  posterId: string | null
}

export function draftOf(item: MediaItem): MediaDraft {
  return {
    name: item.name ?? '',
    alt: { ...item.alt },
    caption: { ...item.caption },
    source: item.source ?? '',
    licence: item.licence ?? '',
    tags: [...(item.tags ?? [])],
    focal: item.focal_x != null && item.focal_y != null ? { x: item.focal_x, y: item.focal_y } : null,
    posterId: item.poster_id ?? null,
  }
}

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export const sameDraft = (a: MediaDraft, b: MediaDraft): boolean => equal(a, b)

/** One text per language: the ones typed here over `before`, every other as it is now. */
function typedOver(mine: Record<string, string>, before: Record<string, string>, now: Record<string, string>) {
  const typed = Object.entries(mine).filter(([locale, text]) => text !== (before[locale] ?? ''))
  return { ...now, ...Object.fromEntries(typed) }
}

/**
 * What was typed over `before` and not saved, on top of the file as it is
 * now. Everything else is the file's, so someone else's change to another
 * field is not undone by the next save.
 */
export function rebaseDraft(mine: MediaDraft, before: MediaDraft, now: MediaDraft): MediaDraft {
  const pick = <K extends keyof MediaDraft>(key: K): MediaDraft[K] => (equal(mine[key], before[key]) ? now[key] : mine[key])
  return {
    name: pick('name'),
    alt: typedOver(mine.alt, before.alt, now.alt),
    caption: typedOver(mine.caption, before.caption, now.caption),
    source: pick('source'),
    licence: pick('licence'),
    tags: pick('tags'),
    focal: pick('focal'),
    posterId: pick('posterId'),
  }
}

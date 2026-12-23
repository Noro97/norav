/**
 * Unsaved edits kept in the browser, so a crash, a reload or a lost
 * connection costs nothing. Each piece is kept under its own key, by screen,
 * thing and part — a section's English, its Russian, its own settings — so
 * restoring one part never overwrites another that was saved meanwhile.
 *
 * The store is anything shaped like `localStorage`, so the tests pass a map.
 * Every call survives a store that throws (private windows, a full quota):
 * keeping a copy is a convenience, never a reason for an edit to fail.
 */

export interface DraftStore {
  readonly length: number
  key(index: number): string | null
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface StoredDraft {
  /** Where it belongs: `['page', 'work', '<block id>', 'ru']`. */
  scope: string[]
  value: unknown
  /** The version the edit was made on, so restoring it still meets the conflict check. */
  version: number | string | null
  /** In a translation, the fields holding text copied from the source: a save still marks them as behind. */
  copied?: string[]
  /** When it was last written, ISO. */
  at: string
}

const PREFIX = 'norav-cms:draft:'
const SEPARATOR = '\u001f'

export const draftKey = (scope: readonly string[]): string => PREFIX + scope.join(SEPARATOR)

/** The browser's store, or null where there is none or it refuses to be read. */
export function browserStore(): DraftStore | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function writeDraft(
  store: DraftStore | null,
  scope: readonly string[],
  value: unknown,
  version: StoredDraft['version'],
  now: Date = new Date(),
  copied?: string[],
): boolean {
  if (!store) return false
  try {
    store.setItem(draftKey(scope), JSON.stringify({ value, version, copied, at: now.toISOString() }))
    return true
  } catch {
    return false
  }
}

export function removeDraft(store: DraftStore | null, scope: readonly string[]): void {
  try {
    store?.removeItem(draftKey(scope))
  } catch {
    // Nothing to keep tidy in a store that can't be written.
  }
}

/** Every draft kept under `prefix`, oldest first. Entries that don't parse are skipped. */
export function readDrafts(store: DraftStore | null, prefix: readonly string[]): StoredDraft[] {
  if (!store) return []
  const start = draftKey(prefix)
  const found: StoredDraft[] = []
  try {
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index)
      if (!key || !(key === start || key.startsWith(start + SEPARATOR))) continue
      const parsed = parse(store.getItem(key))
      if (parsed) found.push({ scope: key.slice(PREFIX.length).split(SEPARATOR), ...parsed })
    }
  } catch {
    return []
  }
  return found.sort((a, b) => a.at.localeCompare(b.at))
}

function parse(raw: string | null): Omit<StoredDraft, 'scope'> | null {
  if (!raw) return null
  try {
    const data = JSON.parse(raw) as Partial<StoredDraft>
    if (typeof data.at !== 'string' || !('value' in data)) return null
    const version = typeof data.version === 'number' || typeof data.version === 'string' ? data.version : null
    const copied = Array.isArray(data.copied) ? data.copied.filter((path): path is string => typeof path === 'string') : []
    return { value: data.value, version, at: data.at, ...(copied.length > 0 ? { copied } : {}) }
  } catch {
    return null
  }
}

export interface DraftEntry {
  scope: string[]
  value: unknown
  version: StoredDraft['version']
  copied?: string[]
}

/**
 * Brings the store in line with what is unsaved now: every entry written, and
 * every key this screen wrote before that is no longer unsaved removed.
 * Returns the keys written, for the next call. Keys it never wrote — drafts
 * waiting to be restored — are left alone.
 */
export function syncDrafts(
  store: DraftStore | null,
  entries: DraftEntry[],
  written: ReadonlySet<string>,
  now: Date = new Date(),
): Set<string> {
  const next = new Set<string>()
  for (const entry of entries) {
    if (writeDraft(store, entry.scope, entry.value, entry.version, now, entry.copied)) next.add(draftKey(entry.scope))
  }
  for (const key of written) {
    if (!next.has(key)) {
      try {
        store?.removeItem(key)
      } catch {
        // As above.
      }
    }
  }
  return next
}

/**
 * What was kept under `prefix` that still says something the server doesn't,
 * to offer back. The rest — the same as what was saved, or for something
 * gone — is removed, so it is never offered later.
 */
export function differingDrafts(
  store: DraftStore | null,
  prefix: readonly string[],
  differs: (stored: StoredDraft) => boolean,
): StoredDraft[] {
  const offered: StoredDraft[] = []
  for (const stored of readDrafts(store, prefix)) {
    if (differs(stored)) offered.push(stored)
    else removeDraft(store, stored.scope)
  }
  return offered
}

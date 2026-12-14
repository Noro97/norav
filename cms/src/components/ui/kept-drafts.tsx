'use client'

import { useCallback, useEffect, useRef } from 'react'
import { browserStore, draftKey, removeDraft, syncDrafts, type DraftEntry, type StoredDraft } from '@/lib/local-drafts'
import { clockTime } from '@/lib/save-outcome'
import { shortDate } from '@/lib/format'

const NONE: readonly StoredDraft[] = []

/**
 * Keeps a screen's unsaved edits in the browser while they are unsaved.
 * `entries` is what is unsaved now (memoised, so this runs on edits only);
 * null while the screen is still loading, when nothing is touched. `owner`
 * names what the screen has open, for a screen that opens one thing after
 * another (a post): what the last one left stays kept when the next opens.
 * `offered` are the kept drafts on offer, left alone until answered. Returns
 * `adopt`, which makes restored drafts this screen's to tidy once saved.
 */
export function useKeptDrafts(entries: DraftEntry[] | null, owner?: string, offered: readonly StoredDraft[] = NONE) {
  const written = useRef<Set<string>>(new Set())
  const lastOwner = useRef(owner)

  useEffect(() => {
    if (lastOwner.current !== owner) {
      lastOwner.current = owner
      written.current = new Set()
    }
    if (!entries) return
    // A kept draft on offer stays as it was until the person restores or
    // discards it, even when they type in the same part meanwhile.
    const waiting = new Set(offered.map((draft) => draftKey(draft.scope)))
    const own = waiting.size ? entries.filter((entry) => !waiting.has(draftKey(entry.scope))) : entries
    const mine = waiting.size ? new Set([...written.current].filter((key) => !waiting.has(key))) : written.current
    written.current = syncDrafts(browserStore(), own, mine)
  }, [entries, owner, offered])

  const adopt = useCallback((drafts: StoredDraft[]) => {
    written.current = new Set([...written.current, ...drafts.map((draft) => draftKey(draft.scope))])
  }, [])

  return { adopt }
}

/** Forgets drafts the person chose not to restore. */
export function discardKept(drafts: StoredDraft[]) {
  const store = browserStore()
  for (const draft of drafts) removeDraft(store, draft.scope)
}

/** "14:02", or "12 Dec 2026, 14:02" for an edit from another day. */
export function keptWhen(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const sameDay = date.toDateString() === now.toDateString()
  return sameDay ? clockTime(date) : `${shortDate(iso)}, ${clockTime(date)}`
}

/**
 * After a crash or a reload: edits that never reached the server are still on
 * this device. Offered once, above the form, to bring back or let go.
 */
export function RecoveryBanner({
  drafts,
  what,
  onRestore,
  onDiscard,
}: {
  drafts: StoredDraft[]
  /** "2 sections", "this post". */
  what: string
  onRestore: () => void
  onDiscard: () => void
}) {
  const newest = drafts[drafts.length - 1]
  if (!newest) return null
  return (
    <div className="notice notice-warn recovery" role="status">
      <span className="dot dot-warn" aria-hidden="true" />
      <div className="grid min-w-0 gap-3">
        <p className="m-0">
          Edits to {what} from {keptWhen(newest.at)} never reached the server. This device kept them.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary btn-sm" onClick={onRestore}>
            Restore them
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onDiscard}>
            Discard
          </button>
        </div>
      </div>
    </div>
  )
}

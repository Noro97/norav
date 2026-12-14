'use client'

import { useCallback, useMemo, useState, type MutableRefObject } from 'react'
import type { Locale, SerializedCollectionDefinition } from '@norav/content-schema'
import { apiFetch, isStaleVersion, jsonInit, send, type ApiBody } from '@/lib/api-client'
import { entryIssues } from '@/lib/form-errors'
import { browserStore, differingDrafts, type DraftEntry, type StoredDraft } from '@/lib/local-drafts'
import { editDraft, editRevision, isDirty, sentOf, settleSaved, type Work } from '@/lib/page-drafts'
import { refusal, sameValue, type HeldConflict } from '@/lib/draft-diff'
import { combineOutcomes, fixReason, NOTHING_TO_SAVE, OFFLINE, SAVED, type SaveOutcome } from '@/lib/save-outcome'
import { count } from '@/lib/format'
import { useAutosave } from '../ui/autosave'
import { discardKept, useKeptDrafts } from '../ui/kept-drafts'
import { entryPatch, withSavedEntry, type CollectionEntry, type EntryDraft } from './entry-drafts'

export type EntryConflict = HeldConflict<EntryDraft>
type Part = Locale | 'own'

/** The part of a row a kept copy holds: a language's text, or the row's own fields. */
function partOf(draft: EntryDraft, part: Part): unknown {
  if (part === 'own') return { isVisible: draft.isVisible, slug: draft.slug, data: draft.data }
  return draft.content[part]
}

function withPart(draft: EntryDraft, part: Part, value: unknown, version: StoredDraft['version']): EntryDraft {
  const base = typeof version === 'number' ? { ...draft, version } : draft
  if (part === 'own') {
    const own = (value ?? {}) as Partial<Pick<EntryDraft, 'isVisible' | 'slug' | 'data'>>
    return { ...base, isVisible: own.isVisible ?? draft.isVisible, slug: own.slug ?? draft.slug, data: own.data ?? draft.data }
  }
  return { ...base, content: { ...draft.content, [part]: (value ?? {}) as Record<string, unknown> } }
}

/** Why a row can't be saved as it stands, before asking the server. */
export function entryProblem(collection: string, draft: EntryDraft, locales: readonly Locale[]): string | null {
  const paths = new Set<string>()
  for (const locale of locales) {
    for (const path of Object.keys(entryIssues(collection, draft.content[locale] ?? {}, draft.data))) paths.add(path)
  }
  if (!draft.slug.trim()) paths.add('slug')
  return paths.size > 0 ? fixReason(paths.size) : null
}

/**
 * Saving a collection's rows: each dirty one, every dirty language with it,
 * once typing pauses; Save all and ⌘S at once. Unsaved parts are kept on
 * this device and offered back after a crash or a reload, like a page's.
 */
export function useEntrySaving({
  definition,
  locales,
  sourceLocale,
  entries,
  entriesRef,
  updateEntries,
  work,
  workRef,
  updateWork,
  conflictsRef,
  setConflicts,
  onRefused,
  onSaved,
}: {
  definition: SerializedCollectionDefinition
  locales: Locale[]
  sourceLocale: Locale
  entries: CollectionEntry[] | null
  entriesRef: MutableRefObject<CollectionEntry[] | null>
  updateEntries: (update: (current: CollectionEntry[] | null) => CollectionEntry[] | null) => void
  work: Work<EntryDraft>
  workRef: MutableRefObject<Work<EntryDraft>>
  updateWork: (update: (current: Work<EntryDraft>) => Work<EntryDraft>) => void
  conflictsRef: MutableRefObject<Record<string, EntryConflict>>
  setConflicts: (update: (current: Record<string, EntryConflict>) => Record<string, EntryConflict>) => void
  onRefused: (id: string, body: ApiBody | null) => void
  onSaved: () => void
}) {
  const key = definition.key

  const saveEntry = useCallback(
    async (id: string): Promise<SaveOutcome> => {
      const current = workRef.current
      const draft = current.drafts[id]
      const mark = current.dirty[id]
      if (!draft || !isDirty(mark)) return NOTHING_TO_SAVE
      if (conflictsRef.current[id]?.kind === 'refused') return { kind: 'conflict' }
      const problem = entryProblem(key, draft, mark?.locales.length ? mark.locales : [sourceLocale])
      if (problem) return { kind: 'refused', reason: problem }

      const sent = sentOf(current, id)
      const patch = entryPatch(draft, mark, definition.form, sourceLocale)
      const { response, body } = await send(() => apiFetch(`/api/admin/entries/${id}`, jsonInit('PATCH', patch)))
      if (!response) return OFFLINE
      if (isStaleVersion(response, body)) {
        setConflicts((all) => ({ ...all, [id]: refusal(all[id], draft) }))
        return { kind: 'conflict' }
      }
      if (!response.ok) {
        onRefused(id, body)
        return { kind: 'refused', reason: body?.error?.message ?? 'the server refused it' }
      }

      const version = Number(body?.data?.version)
      const slug = String(body?.data?.slug ?? patch.slug)
      // The server may tidy the slug; one typed over since stays as typed.
      updateWork((all) =>
        settleSaved(all, id, (existing) => ({ ...existing, version, slug: existing.slug === patch.slug ? slug : existing.slug }), sent),
      )
      updateEntries(
        (all) =>
          all?.map((entry) =>
            entry.id === id
              ? withSavedEntry(entry, { version, slug, isVisible: patch.isVisible, data: patch.data }, patch.translations, body?.data?.statuses)
              : entry,
          ) ?? all,
      )
      return SAVED
    },
    [workRef, conflictsRef, key, sourceLocale, definition.form, setConflicts, onRefused, updateWork, updateEntries],
  )

  /** Every dirty row, one request each, in the table's order. */
  const flush = useCallback(async (): Promise<SaveOutcome> => {
    const outcomes: SaveOutcome[] = []
    for (const entry of entriesRef.current ?? []) {
      if (isDirty(workRef.current.dirty[entry.id])) outcomes.push(await saveEntry(entry.id))
    }
    if (outcomes.some((one) => one.kind === 'saved' && one.wrote)) onSaved()
    return combineOutcomes(outcomes)
  }, [entriesRef, workRef, saveEntry, onSaved])

  const dirty = Object.values(work.dirty).some(isDirty)
  const autosave = useAutosave({ dirty, revision: editRevision(work), flush })

  const kept = useMemo<DraftEntry[] | null>(() => {
    if (!entries) return null
    return Object.entries(work.dirty).flatMap(([id, mark]) => {
      const draft = work.drafts[id]
      if (!draft) return []
      const parts: Part[] = [...(mark.own ? ['own' as const] : []), ...mark.locales]
      return parts.map((part) => ({ scope: ['collection', key, id, part], value: partOf(draft, part), version: draft.version }))
    })
  }, [entries, work.dirty, work.drafts, key])
  const [offered, setOffered] = useState<StoredDraft[]>([])
  const { adopt } = useKeptDrafts(kept, undefined, offered)

  /** After the first read: what this device kept that the server doesn't hold. */
  const checkKept = useCallback(
    (fresh: Record<string, EntryDraft>) => {
      setOffered(
        differingDrafts(browserStore(), ['collection', key], (stored) => {
          const [, , id = '', part = ''] = stored.scope
          const draft = fresh[id]
          if (!draft || !(part === 'own' || locales.includes(part as Locale))) return false
          return !sameValue(stored.value, partOf(draft, part as Part))
        }),
      )
    },
    [key, locales],
  )

  const restore = useCallback(() => {
    for (const stored of offered) {
      const [, , id = '', part = ''] = stored.scope
      updateWork((all) => editDraft(all, id, part as Part, (draft) => withPart(draft, part as Part, stored.value, stored.version)))
    }
    adopt(offered)
    setOffered([])
  }, [offered, updateWork, adopt])

  const discard = useCallback(() => {
    discardKept(offered)
    setOffered([])
  }, [offered])

  const rows = new Set(offered.map((stored) => stored.scope[2])).size
  const recovery = offered.length > 0 ? { drafts: offered, what: count(rows, 'row'), restore, discard } : null

  return { autosave, saveEntry, checkKept, recovery }
}

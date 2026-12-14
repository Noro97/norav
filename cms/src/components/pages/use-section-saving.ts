'use client'

import { useCallback, useMemo, useState, type MutableRefObject } from 'react'
import type { Locale, SerializedBlockDefinition } from '@norav/content-schema'
import { apiFetch, isStaleVersion, jsonInit, send, type ApiBody } from '@/lib/api-client'
import { blockIssues } from '@/lib/form-errors'
import { browserStore, differingDrafts, type DraftEntry, type StoredDraft } from '@/lib/local-drafts'
import {
  anchorProblem,
  blockPatch,
  editDraft,
  editRevision,
  isDirty,
  sentOf,
  settleSaved,
  withSavedTranslations,
  type Draft,
  type EditorBlock,
  type Work,
} from '@/lib/page-drafts'
import { refusal, sameValue, type HeldConflict } from '@/lib/draft-diff'
import { combineOutcomes, fixReason, NOTHING_TO_SAVE, OFFLINE, SAVED, type SaveOutcome } from '@/lib/save-outcome'
import { count } from '@/lib/format'
import { useAutosave } from '../ui/autosave'
import { forgetAnchors } from '../form/LinkTargetPicker'
import { discardKept, useKeptDrafts } from '../ui/kept-drafts'

export type Conflict = HeldConflict<Draft>

/** A save the server refused, for the form to show when its section is on screen. */
export interface Refusal {
  id: string
  body: ApiBody | null
  /** The anchor was taken: a 409 that is not a stale version. */
  anchorTaken: boolean
}

type Part = Locale | 'own'

/** The part of a draft a kept copy holds: a language's text, or the section's own fields. */
function partOf(draft: Draft, part: Part): unknown {
  if (part === 'own') return { isVisible: draft.isVisible, settings: draft.settings, anchorId: draft.anchorId ?? '' }
  return draft.content[part]
}

function withPart(draft: Draft, part: Part, value: unknown, version: StoredDraft['version']): Draft {
  const base = typeof version === 'number' ? { ...draft, version } : draft
  if (part === 'own') {
    const own = (value ?? {}) as Partial<Pick<Draft, 'isVisible' | 'settings' | 'anchorId'>>
    return {
      ...base,
      isVisible: own.isVisible ?? draft.isVisible,
      settings: own.settings ?? draft.settings,
      anchorId: own.anchorId ?? draft.anchorId,
    }
  }
  return { ...base, content: { ...draft.content, [part]: (value ?? {}) as Record<string, unknown> } }
}

/** Why a section can't be saved as it stands, before asking the server. */
export function sectionProblem(
  block: EditorBlock,
  draft: Draft,
  locales: readonly Locale[],
  others: readonly (string | null | undefined)[],
): string | null {
  let problems = 0
  const seen = new Set<string>()
  for (const locale of locales) {
    for (const path of Object.keys(blockIssues(block.type, draft.content[locale] ?? {}, draft.settings))) {
      if (!seen.has(path)) problems += 1
      seen.add(path)
    }
  }
  if (problems > 0) return fixReason(problems)
  return anchorProblem(draft.anchorId ?? '', others) ? 'the anchor needs a fix' : null
}

/**
 * Saving a page's sections: each dirty one, every dirty language with it,
 * once typing pauses; Save all and ⌘S at once. While unsaved, each part is
 * kept on this device, and after a crash or reload what was kept is offered
 * back. Reads and settles through refs, so a save that comes back after more
 * typing leaves that typing unsaved.
 */
export function useSectionSaving({
  slug,
  definitionsByType,
  locales,
  sourceLocale,
  blocks,
  blocksRef,
  updateBlocks,
  work,
  workRef,
  updateWork,
  conflictsRef,
  setConflicts,
  onRefused,
  onSaved,
}: {
  slug: string
  definitionsByType: Map<string, SerializedBlockDefinition>
  locales: Locale[]
  sourceLocale: Locale
  blocks: EditorBlock[] | null
  blocksRef: MutableRefObject<EditorBlock[] | null>
  updateBlocks: (update: (current: EditorBlock[] | null) => EditorBlock[] | null) => void
  work: Work<Draft>
  workRef: MutableRefObject<Work<Draft>>
  updateWork: (update: (current: Work<Draft>) => Work<Draft>) => void
  conflictsRef: MutableRefObject<Record<string, Conflict>>
  setConflicts: (update: (current: Record<string, Conflict>) => Record<string, Conflict>) => void
  onRefused: (refusal: Refusal) => void
  onSaved: () => void
}) {
  const saveSection = useCallback(
    async (id: string): Promise<SaveOutcome> => {
      const current = workRef.current
      const draft = current.drafts[id]
      const mark = current.dirty[id]
      const block = blocksRef.current?.find((candidate) => candidate.id === id)
      if (!draft || !block || !isDirty(mark)) return NOTHING_TO_SAVE
      if (conflictsRef.current[id]?.kind === 'refused') return { kind: 'conflict' }

      const others = (blocksRef.current ?? [])
        .filter((candidate) => candidate.id !== id)
        .map((candidate) => current.drafts[candidate.id]?.anchorId ?? candidate.anchor_id)
      const problem = sectionProblem(block, draft, mark?.locales.length ? mark.locales : [sourceLocale], others)
      if (problem) return { kind: 'refused', reason: problem }

      const sent = sentOf(current, id)
      const patch = blockPatch(draft, mark, definitionsByType.get(block.type)?.form, sourceLocale, block.anchor_id)
      const { response, body } = await send(() => apiFetch(`/api/admin/blocks/${id}`, jsonInit('PATCH', patch)))
      if (!response) return OFFLINE
      if (isStaleVersion(response, body)) {
        setConflicts((all) => ({ ...all, [id]: refusal(all[id], draft) }))
        return { kind: 'conflict' }
      }
      const anchorSent = 'anchorId' in patch
      if (!response.ok) {
        onRefused({ id, body, anchorTaken: response.status === 409 && anchorSent })
        return { kind: 'refused', reason: response.status === 409 && anchorSent ? 'the anchor is taken' : 'the server refused it' }
      }

      const version = Number(body?.data?.version)
      if (anchorSent) forgetAnchors(slug)
      updateWork((all) => settleSaved(all, id, (existing) => ({ ...existing, version }), sent))
      updateBlocks(
        (all) =>
          all?.map((candidate) => {
            if (candidate.id !== id) return candidate
            const saved = withSavedTranslations(candidate, version, patch.translations, body?.data?.statuses)
            return anchorSent ? { ...saved, anchor_id: patch.anchorId ?? null } : saved
          }) ?? all,
      )
      return SAVED
    },
    [workRef, blocksRef, conflictsRef, definitionsByType, sourceLocale, setConflicts, onRefused, updateWork, updateBlocks, slug],
  )

  /** Every dirty section, one request each, in the page's order. */
  const flush = useCallback(async (): Promise<SaveOutcome> => {
    const order = (blocksRef.current ?? []).map((block) => block.id)
    const outcomes: SaveOutcome[] = []
    for (const id of order) {
      if (isDirty(workRef.current.dirty[id])) outcomes.push(await saveSection(id))
    }
    const outcome = combineOutcomes(outcomes)
    if (outcomes.some((one) => one.kind === 'saved' && one.wrote)) onSaved()
    return outcome
  }, [blocksRef, workRef, saveSection, onSaved])

  const dirty = Object.values(work.dirty).some(isDirty)
  // A section waiting on "Reload this section" isn't saved on its own; the rest of the page still is.
  const autosave = useAutosave({ dirty, revision: editRevision(work), flush })

  // What is unsaved now, kept on this device by page, section and part.
  const entries = useMemo<DraftEntry[] | null>(() => {
    if (!blocks) return null
    return Object.entries(work.dirty).flatMap(([id, mark]) => {
      const draft = work.drafts[id]
      if (!draft) return []
      const parts: Part[] = [...(mark.own ? ['own' as const] : []), ...mark.locales]
      return parts.map((part) => ({ scope: ['page', slug, id, part], value: partOf(draft, part), version: draft.version }))
    })
  }, [blocks, work.dirty, work.drafts, slug])
  const [offered, setOffered] = useState<StoredDraft[]>([])
  const { adopt } = useKeptDrafts(entries, undefined, offered)

  /** After the page's first read: what this device kept that the server doesn't hold. */
  const checkKept = useCallback(
    (fresh: Record<string, Draft>) => {
      const differing = differingDrafts(browserStore(), ['page', slug], (stored) => {
        const [, , id = '', part = ''] = stored.scope
        const draft = fresh[id]
        if (!draft || !(part === 'own' || locales.includes(part as Locale))) return false
        return !sameValue(stored.value, partOf(draft, part as Part))
      })
      setOffered(differing)
    },
    [slug, locales],
  )

  const restoreKept = useCallback(() => {
    for (const stored of offered) {
      const [, , id = '', part = ''] = stored.scope
      updateWork((all) => editDraft(all, id, part as Part, (draft) => withPart(draft, part as Part, stored.value, stored.version)))
    }
    adopt(offered)
    setOffered([])
  }, [offered, updateWork, adopt])

  const discardOffered = useCallback(() => {
    discardKept(offered)
    setOffered([])
  }, [offered])

  const keptSections = new Set(offered.map((stored) => stored.scope[2])).size
  const recovery =
    offered.length > 0
      ? { drafts: offered, what: count(keptSections, 'section'), restore: restoreKept, discard: discardOffered }
      : null

  return { autosave, saveSection, checkKept, recovery }
}

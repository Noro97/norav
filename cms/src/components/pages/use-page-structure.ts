'use client'

import { useCallback, useEffect, useRef, type MutableRefObject } from 'react'
import type { Locale, SerializedBlockDefinition } from '@norav/content-schema'
import type { WorkspaceView } from '@/lib/admin-route'
import { apiFetch, jsonInit, send, type ApiBody } from '@/lib/api-client'
import {
  blockPatch,
  isDirty,
  neighbourOf,
  type DirtyMark,
  type Draft,
  type EditorBlock,
  type Work,
} from '@/lib/page-drafts'
import type { SaveOutcome } from '@/lib/save-outcome'
import { pagePath } from '../shell/admin-context'
import type { Feedback } from '../ui/feedback'
import type { Confirm } from '../ui/confirm'
import { UNDO_WINDOW, useMoveUndo, type Toaster } from '../ui/toast'
import { moved } from '../ui/reorder'
import type { Conflict } from './use-section-saving'

export type Busy = 'add' | 'remove' | 'move' | 'duplicate' | 'reload'

/** The items in the order `ids` names; any it doesn't name keep their place at the end. */
export function inOrder<T extends { id: string }>(items: T[], ids: readonly string[]): T[] {
  const rank = new Map(ids.map((id, index) => [id, index]))
  return [...items].sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity))
}

/** What a removed section held that was never saved, brought back with it by Undo. */
interface Held {
  draft: Draft
  mark: DirtyMark
}

/**
 * Changing a page's structure: order, add, remove, duplicate, move to another
 * page. A reorder changes the list at once and sends one request, with no
 * reload; a remove or a move offers Undo for eight seconds. Each waits for a
 * save in flight first, so the two never race on a section's version.
 */
export function usePageStructure({
  slug,
  definitionsByType,
  sourceLocale,
  blocksRef,
  updateBlocks,
  workRef,
  updateWork,
  conflictsRef,
  load,
  idle,
  saveSection,
  setBusy,
  setFeedback,
  restoreFocus,
  reloadPages,
  refreshPlan,
  toast,
  confirm,
  go,
}: {
  slug: string
  definitionsByType: Map<string, SerializedBlockDefinition>
  sourceLocale: Locale
  blocksRef: MutableRefObject<EditorBlock[] | null>
  updateBlocks: (update: (current: EditorBlock[] | null) => EditorBlock[] | null) => void
  workRef: MutableRefObject<Work<Draft>>
  updateWork: (update: (current: Work<Draft>) => Work<Draft>) => void
  conflictsRef: MutableRefObject<Record<string, Conflict>>
  load: (selectId?: string) => Promise<boolean>
  idle: () => Promise<void>
  saveSection: (id: string) => Promise<SaveOutcome>
  setBusy: (busy: Busy | null) => void
  setFeedback: (feedback: Feedback | null) => void
  restoreFocus: (element: Element | null) => void
  reloadPages: () => Promise<void>
  refreshPlan: () => Promise<void>
  toast: Toaster
  confirm: Confirm
  go: (view: WorkspaceView) => void
}) {
  // Undo reloads this page's editor, so it goes when the editor does: on
  // another page it would leave that page's list behind the server. The
  // Trash still has a removed section.
  const undoToasts = useRef(new Set<number>())
  useEffect(() => {
    const { dismiss } = toast
    const open = undoToasts.current
    return () => {
      for (const id of open) dismiss(id)
    }
  }, [toast])
  const offerUndo = useCallback(
    (message: string, run: () => void | Promise<void>) => {
      const id = toast.show({
        message,
        action: { label: 'Undo', run },
        duration: UNDO_WINDOW,
        onDismiss: () => undoToasts.current.delete(id),
      })
      undoToasts.current.add(id)
    },
    [toast],
  )

  const labelOf = useCallback(
    (id: string) =>
      definitionsByType.get(blocksRef.current?.find((block) => block.id === id)?.type ?? '')?.label ?? 'this section',
    [definitionsByType, blocksRef],
  )

  /** Runs a change to the page's structure, then reads the page again. Returns the body on success. */
  const structural = useCallback(
    async (
      action: Exclude<Busy, 'reload'>,
      request: () => Promise<Response>,
      done: string | null,
      selectAfter?: (body: ApiBody | null) => string | undefined,
    ): Promise<ApiBody | null> => {
      const element = document.activeElement
      await idle()
      setBusy(action)
      setFeedback(null)
      const { response, body } = await send(request)
      if (!response?.ok) {
        setBusy(null)
        setFeedback({ kind: 'err', message: body?.error?.message ?? 'That did not work. Nothing changed.' })
        restoreFocus(element)
        return null
      }
      await load(selectAfter?.(body))
      setBusy(null)
      if (done) setFeedback({ kind: 'ok', message: done })
      restoreFocus(element)
      void reloadPages()
      void refreshPlan()
      return body ?? {}
    },
    [idle, setBusy, setFeedback, restoreFocus, load, reloadPages, refreshPlan],
  )

  // Orders are sent one after another, so the server ends on the last one asked for.
  const orders = useRef<Promise<unknown>>(Promise.resolve())
  const offerMoveUndo = useMoveUndo()

  const sendOrder = useCallback(
    (order: string[], fallback: string[]) => {
      orders.current = orders.current.then(async () => {
        const { response, body } = await send(() =>
          apiFetch('/api/admin/blocks/reorder', jsonInit('POST', { pageSlug: slug, order })),
        )
        if (response?.ok) {
          void refreshPlan()
          return
        }
        updateBlocks((all) => (all ? inOrder(all, fallback) : all))
        setFeedback({
          kind: 'err',
          message: `${body?.error?.message ?? 'The new order did not reach the server.'} The list is back in the order it has.`,
        })
      })
    },
    [slug, refreshPlan, updateBlocks, setFeedback],
  )

  const undoReorder = useCallback(
    (before: string[]) => {
      const now = (blocksRef.current ?? []).map((block) => block.id)
      updateBlocks((all) => (all ? inOrder(all, before) : all))
      sendOrder(before, now)
    },
    [blocksRef, updateBlocks, sendOrder],
  )

  /** Moves a section within the page: dragged, Alt+↑/↓, or the arrows. */
  const reorder = useCallback(
    (from: number, to: number) => {
      const current = blocksRef.current
      const block = current?.[from]
      if (!current || !block || from === to || to < 0 || to >= current.length) return
      const before = current.map((candidate) => candidate.id)
      const next = moved(current, from, to)
      updateBlocks(() => next)
      setFeedback(null)
      sendOrder(
        next.map((candidate) => candidate.id),
        before,
      )

      offerMoveUndo(
        `Moved “${labelOf(block.id)}” to ${to + 1} of ${next.length}. Publish to put the new order live.`,
        before,
        undoReorder,
      )
    },
    [blocksRef, updateBlocks, setFeedback, sendOrder, offerMoveUndo, labelOf, undoReorder],
  )

  const bringBack = useCallback(
    async (id: string, label: string, held: Held | null) => {
      const { response, body } = await send(() => apiFetch(`/api/admin/trash/section/${id}`, { method: 'POST' }))
      if (!response?.ok) {
        toast.show({
          kind: 'err',
          message: `“${label}” did not come back: ${body?.error?.message ?? 'the server did not answer'}. It is still in the Trash.`,
        })
        return
      }
      await load(id)
      if (held) {
        updateWork((all) => {
          const fresh = all.drafts[id]
          if (!fresh) return all
          return {
            ...all,
            drafts: { ...all.drafts, [id]: { ...held.draft, version: fresh.version } },
            dirty: { ...all.dirty, [id]: held.mark },
          }
        })
      }
      if (body?.data?.note) toast.show({ kind: 'warn', message: String(body.data.note) })
      void reloadPages()
      void refreshPlan()
    },
    [toast, load, updateWork, reloadPages, refreshPlan],
  )

  /** Removes a section at once. It goes to the Trash, and Undo brings it back as it was. */
  const remove = useCallback(
    async (id: string) => {
      const label = labelOf(id)
      await idle()
      // What is typed is saved first, so the section in the Trash is the one on screen.
      if (isDirty(workRef.current.dirty[id]) && conflictsRef.current[id]?.kind !== 'refused') await saveSection(id)
      const draft = workRef.current.drafts[id]
      const mark = workRef.current.dirty[id]
      const held = draft && mark && isDirty(mark) ? { draft, mark } : null
      const next = neighbourOf(
        (blocksRef.current ?? []).map((block) => block.id),
        id,
      )
      const body = await structural('remove', () => apiFetch(`/api/admin/blocks/${id}`, { method: 'DELETE' }), null, () => next)
      if (!body) return
      offerUndo(`Removed “${label}”. It is in the Trash.`, () => bringBack(id, label, held))
    },
    [labelOf, idle, workRef, conflictsRef, saveSection, blocksRef, structural, offerUndo, bringBack],
  )

  /** Adds a section after `afterId`, or at the top of the page without one. */
  const add = useCallback(
    async (type: string, afterId: string | null) => {
      const label = definitionsByType.get(type)?.label ?? type
      const body = await structural(
        'add',
        () =>
          apiFetch('/api/admin/blocks', jsonInit('POST', { pageSlug: slug, type, ...(afterId ? { afterId } : { at: 'start' }) })),
        `Added “${label}”. Fill it in; it saves as you type.`,
        (answer) => answer?.data?.id,
      )
      return body !== null
    },
    [definitionsByType, structural, slug],
  )

  /** Copies a section, as saved, below itself or to the end of another page. */
  const duplicate = useCallback(
    async (id: string, target: string = slug) => {
      const label = labelOf(id)
      await idle()
      if (isDirty(workRef.current.dirty[id])) await saveSection(id)
      if (isDirty(workRef.current.dirty[id])) {
        setFeedback({ kind: 'err', message: `“${label}” has edits that did not save, so it was not copied. Fix what is marked, then copy it.` })
        return
      }
      const here = target === slug
      const body = await structural(
        'duplicate',
        () => apiFetch(`/api/admin/blocks/${id}/duplicate`, jsonInit('POST', { pageSlug: target })),
        here ? `Copied “${label}”. The copy is below the original.` : null,
        (answer) => (here ? answer?.data?.id : undefined),
      )
      if (!body || here) return
      toast.show({
        message: `Copied “${label}” to the end of ${pagePath(target)}.`,
        action: { label: 'Open it', run: () => go({ kind: 'page', slug: target }) },
      })
    },
    [slug, labelOf, idle, workRef, saveSection, setFeedback, structural, toast, go],
  )

  /** Brings a moved section back, to the place it had. */
  const undoMove = useCallback(
    async (id: string, version: number, order: string[], label: string) => {
      const back = await send(() => apiFetch(`/api/admin/blocks/${id}`, jsonInit('PATCH', { version, pageSlug: slug })))
      if (!back.response?.ok) {
        toast.show({
          kind: 'err',
          message: `“${label}” could not be moved back: ${back.body?.error?.message ?? 'the server did not answer'}. It is still on the other page.`,
        })
        return
      }
      const reordered = await send(() => apiFetch('/api/admin/blocks/reorder', jsonInit('POST', { pageSlug: slug, order })))
      if (!reordered.response?.ok) {
        toast.show({ kind: 'warn', message: `“${label}” is back, at the end of ${pagePath(slug)}. Move it up to where it was.` })
      }
      await load(id)
      void reloadPages()
      void refreshPlan()
    },
    [slug, toast, load, reloadPages, refreshPlan],
  )

  /** Moves a section to the end of another page, its unsaved edits with it, and offers Undo. */
  const moveToPage = useCallback(
    async (id: string, target: string) => {
      await idle()
      const held = workRef.current.drafts[id]
      const block = blocksRef.current?.find((candidate) => candidate.id === id)
      if (!held || !block || !blocksRef.current) return
      const label = labelOf(id)
      const mark = workRef.current.dirty[id]
      const unsaved = isDirty(mark)
      // Text held beside a reloaded version isn't in the form, so the move can't carry it.
      const heldText = conflictsRef.current[id]?.kind === 'reloaded'
      const yes = await confirm({
        title: `Move “${label}” to ${pagePath(target)}?`,
        body: `It goes at the end of that page${unsaved ? ', with its unsaved edits saved' : ''}.${
          heldText ? ' The text you had not brought back is discarded.' : ''
        } Publish to put the move live.`,
        confirmLabel: 'Move',
      })
      if (!yes) return

      const order = blocksRef.current.map((candidate) => candidate.id)
      const latest = workRef.current.drafts[id] ?? held
      const form = definitionsByType.get(block.type)?.form
      const patch = unsaved ? blockPatch(latest, workRef.current.dirty[id], form, sourceLocale, block.anchor_id) : { version: latest.version }
      const next = neighbourOf(order, id)
      const body = await structural(
        'move',
        () => apiFetch(`/api/admin/blocks/${id}`, jsonInit('PATCH', { ...patch, pageSlug: target })),
        null,
        () => next,
      )
      const version = body?.data?.version
      if (typeof version !== 'number') return
      offerUndo(`Moved “${label}” to the end of ${pagePath(target)}.`, () => undoMove(id, version, order, label))
    },
    [idle, workRef, blocksRef, labelOf, conflictsRef, confirm, definitionsByType, sourceLocale, structural, offerUndo, undoMove],
  )

  return { reorder, remove, add, duplicate, moveToPage, labelOf }
}

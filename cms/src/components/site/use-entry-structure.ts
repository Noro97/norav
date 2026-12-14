'use client'

import { useCallback, useEffect, useRef, type MutableRefObject } from 'react'
import { apiFetch, jsonInit, send, type ApiBody } from '@/lib/api-client'
import { isDirty, type DirtyMark, type Work } from '@/lib/page-drafts'
import type { SaveOutcome } from '@/lib/save-outcome'
import type { Feedback } from '../ui/feedback'
import { UNDO_WINDOW, useMoveUndo, type Toaster } from '../ui/toast'
import { moved } from '../ui/reorder'
import { inOrder } from '../pages/use-page-structure'
import type { CollectionEntry, EntryDraft } from './entry-drafts'
import type { EntryConflict } from './use-entry-saving'

export type EntryBusy = 'add' | 'remove' | 'duplicate' | 'reload'

/**
 * Changing a collection's rows: order, add, copy, remove. A reorder changes
 * the table at once and sends one request, with no reload; a removal offers
 * Undo for eight seconds. Each runs under the autosave's hold, one at a time.
 */
export function useEntryStructure({
  collection,
  entriesRef,
  updateEntries,
  workRef,
  updateWork,
  conflictsRef,
  load,
  hold,
  saveNow,
  title,
  setBusy,
  setFeedback,
  refreshPlan,
  toast,
}: {
  collection: string
  entriesRef: MutableRefObject<CollectionEntry[] | null>
  updateEntries: (update: (current: CollectionEntry[] | null) => CollectionEntry[] | null) => void
  workRef: MutableRefObject<Work<EntryDraft>>
  updateWork: (update: (current: Work<EntryDraft>) => Work<EntryDraft>) => void
  conflictsRef: MutableRefObject<Record<string, EntryConflict>>
  load: (openAfter?: string) => Promise<boolean>
  hold: <T>(task: () => Promise<T>) => Promise<T>
  saveNow: () => Promise<SaveOutcome>
  title: (id: string) => string
  setBusy: (busy: EntryBusy | null) => void
  setFeedback: (feedback: Feedback | null) => void
  refreshPlan: () => Promise<void>
  toast: Toaster
}) {
  // Undo reloads this table, so it goes when the table does. The Trash still has a removed row.
  const undoToasts = useRef(new Set<number>())
  useEffect(() => {
    const { dismiss } = toast
    const open = undoToasts.current
    return () => {
      for (const id of open) dismiss(id)
    }
  }, [toast])

  const orders = useRef<Promise<unknown>>(Promise.resolve())
  const pendingOrders = useRef(0)
  const orderFailed = useRef<string | null>(null)
  const moveUndo = useMoveUndo()
  const acting = useRef(false)

  /** Runs a change to the rows, then reads them again. `prepare` runs first, under the same hold, and can call it off. */
  const structural = useCallback(
    async (
      action: Exclude<EntryBusy, 'reload'>,
      request: () => Promise<Response>,
      done: string | null,
      openAfter?: (body: ApiBody | null) => string | undefined,
      prepare?: () => Promise<boolean>,
    ): Promise<ApiBody | null> => {
      if (acting.current) return null
      acting.current = true
      setBusy(action)
      setFeedback(null)
      try {
        return await hold(async () => {
          await orders.current
          moveUndo.clear()
          if (prepare && !(await prepare())) return null
          const { response, body } = await send(request)
          if (!response?.ok) {
            setFeedback({ kind: 'err', message: body?.error?.message ?? 'That did not work. Nothing changed.' })
            return null
          }
          const reloaded = await load(openAfter?.(body))
          if (!reloaded) {
            setFeedback({ kind: 'warn', message: 'The rows did not refresh, so the table may be out of date. Reload the page to see it.' })
          } else if (done) {
            setFeedback({ kind: 'ok', message: done })
          }
          void refreshPlan()
          return body ?? {}
        })
      } finally {
        acting.current = false
        setBusy(null)
      }
    },
    [hold, moveUndo, setBusy, setFeedback, load, refreshPlan],
  )

  const sendOrder = useCallback(
    (order: string[]) => {
      pendingOrders.current += 1
      orders.current = orders.current.then(async () => {
        const { response, body } = await send(() =>
          apiFetch('/api/admin/entries/reorder', jsonInit('POST', { collection, order })),
        )
        pendingOrders.current -= 1
        if (!response?.ok) orderFailed.current = body?.error?.message ?? 'The new order did not reach the server.'
        if (pendingOrders.current > 0) return
        const failed = orderFailed.current
        orderFailed.current = null
        if (!failed) {
          void refreshPlan()
          return
        }
        // Later orders may have landed after the one that failed: the table shows what the server has.
        moveUndo.clear()
        await hold(() => load())
        setFeedback({ kind: 'err', message: `${failed} The table is back in the order it has.` })
      })
    },
    [collection, refreshPlan, moveUndo, hold, load, setFeedback],
  )

  const undoReorder = useCallback(
    (before: string[]) => {
      updateEntries((all) => (all ? inOrder(all, before) : all))
      sendOrder(before)
    },
    [updateEntries, sendOrder],
  )

  /** Moves a row: dragged, Alt+↑/↓, or the arrows. */
  const reorder = useCallback(
    (from: number, to: number) => {
      const current = entriesRef.current
      const entry = current?.[from]
      if (acting.current || !current || !entry || from === to || to < 0 || to >= current.length) return
      const before = current.map((candidate) => candidate.id)
      const next = moved(current, from, to)
      updateEntries(() => next)
      setFeedback(null)
      sendOrder(next.map((candidate) => candidate.id))
      moveUndo.offer(`Moved “${title(entry.id)}” to ${to + 1} of ${next.length}. Publish to put the new order live.`, before, undoReorder)
    },
    [entriesRef, updateEntries, setFeedback, sendOrder, moveUndo, title, undoReorder],
  )

  const bringBack = useCallback(
    (id: string, name: string, held: Held | null) =>
      hold(async () => {
        await orders.current
        moveUndo.clear()
        const { response, body } = await send(() => apiFetch(`/api/admin/trash/row/${id}`, { method: 'POST' }))
        if (!response?.ok) {
          toast.show({
            kind: 'err',
            message: `“${name}” did not come back: ${body?.error?.message ?? 'the server did not answer'}. It is still in the Trash.`,
          })
          return
        }
        await load()
        if (held) {
          updateWork((all) => {
            const fresh = all.drafts[id]
            if (!fresh) return all
            return {
              ...all,
              drafts: { ...all.drafts, [id]: { ...held.draft, version: fresh.version, slug: fresh.slug } },
              dirty: { ...all.dirty, [id]: held.mark },
            }
          })
        }
        if (body?.data?.note) toast.show({ kind: 'warn', message: String(body.data.note) })
        void refreshPlan()
      }),
    [hold, moveUndo, toast, load, updateWork, refreshPlan],
  )

  /** Removes a row at once. It goes to the Trash, and Undo brings it back as it was. */
  const remove = useCallback(
    async (id: string) => {
      const name = title(id)
      let held: Held | null = null
      const body = await structural(
        'remove',
        () => apiFetch(`/api/admin/entries/${id}`, { method: 'DELETE' }),
        null,
        undefined,
        async () => {
          if (isDirty(workRef.current.dirty[id]) && conflictsRef.current[id]?.kind !== 'refused') await saveNow()
          const draft = workRef.current.drafts[id]
          const mark = workRef.current.dirty[id]
          held = draft && mark && isDirty(mark) ? { draft, mark } : null
          return true
        },
      )
      if (!body) return
      const toastId = toast.show({
        message: `Removed “${name}”. It is in the Trash.`,
        action: { label: 'Undo', run: () => bringBack(id, name, held) },
        duration: UNDO_WINDOW,
        onDismiss: () => undoToasts.current.delete(toastId),
      })
      undoToasts.current.add(toastId)
    },
    [title, workRef, conflictsRef, saveNow, structural, toast, bringBack],
  )

  const add = useCallback(async () => {
    await structural(
      'add',
      () => apiFetch('/api/admin/entries', jsonInit('POST', { collection, afterId: null })),
      'Added a row. Fill it in; it saves as you type.',
      (body) => body?.data?.id,
    )
  }, [structural, collection])

  /** Copies a row, as saved, right below itself, and opens the copy. */
  const duplicate = useCallback(
    async (id: string) => {
      const name = title(id)
      await structural(
        'duplicate',
        () => apiFetch(`/api/admin/entries/${id}/duplicate`, { method: 'POST' }),
        `Copied “${name}”. The copy is below the original, under a new address.`,
        (body) => body?.data?.id,
        async () => {
          if (isDirty(workRef.current.dirty[id])) await saveNow()
          if (!isDirty(workRef.current.dirty[id])) return true
          setFeedback({ kind: 'err', message: `“${name}” has edits that did not save, so it was not copied. Fix what is marked, then copy it.` })
          return false
        },
      )
    },
    [title, workRef, saveNow, setFeedback, structural],
  )

  return { reorder, remove, add, duplicate }
}

/** What a removed row held that was never saved, brought back with it by Undo. */
interface Held {
  draft: EntryDraft
  mark: DirtyMark
}

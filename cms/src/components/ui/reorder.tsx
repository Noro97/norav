'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type HTMLAttributes,
  type KeyboardEvent,
} from 'react'

/** Where a dragged row would land, relative to the row under the pointer. */
type Over = { index: number; edge: 'before' | 'after' }

/**
 * The index a row ends at when it is dropped on `over`: before or after that
 * row, counted once the row has left its old place. The same as `from` when
 * the drop changes nothing.
 */
export function dropIndex(from: number, over: Over): number {
  const to = over.edge === 'before' ? over.index : over.index + 1
  return from < to ? to - 1 : to
}

/** The list with one item moved, for callers that hold the order themselves. */
export function moved<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items]
  const [item] = next.splice(from, 1)
  if (item !== undefined) next.splice(to, 0, item)
  return next
}

/**
 * Ordering a list by dragging and by the keyboard, with native drag and drop
 * and no library. A row is dragged by its handle, or by itself where it has no
 * inputs; Alt+↑ and Alt+↓ on a row's own control move it one place, and a live
 * region says where it went, since a screen reader sees nothing move.
 *
 * `keys` name the rows in order, so focus can follow the moved row after the
 * list redraws. `onMove` changes the order; the hook holds no copy of it.
 */
export function useReorder({
  keys,
  name,
  disabled,
  onMove,
}: {
  keys: readonly string[]
  /** What a row is called in the announcement: “Hero”, “Proof App”. */
  name: (index: number) => string
  disabled?: boolean
  onMove: (from: number, to: number) => void
}) {
  const [dragging, setDragging] = useState<number | null>(null)
  const [over, setOver] = useState<Over | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const listRef = useRef<HTMLElement | null>(null)

  // After a keyboard move the row's control is drawn in its new place; put the
  // focus back on it, wherever the redraw left it.
  useEffect(() => {
    if (!focusKey) return
    const candidates = listRef.current?.querySelectorAll<HTMLElement>('[data-reorder-key]') ?? []
    const target = [...candidates].find((element) => element.dataset.reorderKey === focusKey)
    if (target && document.activeElement !== target) target.focus()
    setFocusKey(null)
  }, [focusKey, keys])

  const move = useCallback(
    (from: number, to: number, how: 'drag' | 'key' | 'button') => {
      if (disabled || from === to || to < 0 || to >= keys.length) return
      const key = keys[from]
      onMove(from, to)
      setAnnouncement(`${name(from)} moved to position ${to + 1} of ${keys.length}.`)
      if (how === 'key' && key) setFocusKey(key)
    },
    [disabled, keys, name, onMove],
  )

  const reset = () => {
    setDragging(null)
    setOver(null)
  }

  /** Props for a row: what it takes to be dropped on. `draggable` decides whether the row itself is the handle. */
  const rowProps = (index: number, { draggable = true }: { draggable?: boolean } = {}): HTMLAttributes<HTMLElement> & {
    draggable?: boolean
    'data-dragging'?: boolean
    'data-drop'?: Over['edge']
  } => ({
    ...(draggable ? handleProps(index) : {}),
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (dragging === null || disabled) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      const box = event.currentTarget.getBoundingClientRect()
      const edge = event.clientY < box.top + box.height / 2 ? 'before' : 'after'
      if (over?.index !== index || over.edge !== edge) setOver({ index, edge })
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      if (dragging === null) return
      event.preventDefault()
      const target = over ?? { index, edge: 'before' as const }
      move(dragging, dropIndex(dragging, target), 'drag')
      reset()
    },
    'data-dragging': dragging === index || undefined,
    'data-drop': over?.index === index && dragging !== null && dragging !== index ? over.edge : undefined,
  })

  /** Props for what starts a drag: a grip, or a whole row. */
  const handleProps = (index: number) => ({
    draggable: !disabled,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      if (disabled) return
      event.dataTransfer.effectAllowed = 'move'
      // Firefox starts no drag without data.
      event.dataTransfer.setData('text/plain', keys[index] ?? String(index))
      setDragging(index)
    },
    onDragEnd: reset,
  })

  /** Props for a row's own control: Alt+↑ and Alt+↓ move the row. */
  const keyProps = (index: number) => ({
    'data-reorder-key': keys[index],
    'aria-keyshortcuts': 'Alt+ArrowUp Alt+ArrowDown',
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
      event.preventDefault()
      move(index, index + (event.key === 'ArrowUp' ? -1 : 1), 'key')
    },
  })

  return {
    listRef: (element: HTMLElement | null) => {
      listRef.current = element
    },
    rowProps,
    handleProps,
    keyProps,
    /** Move one place from a button, announced like a keyboard move. */
    step: (index: number, delta: number) => move(index, index + delta, 'button'),
    announcement,
  }
}

/** Says where a moved row went, for a screen reader; nothing on screen. */
export function MoveAnnouncer({ message }: { message: string }) {
  return (
    <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </p>
  )
}

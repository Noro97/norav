'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CloseIcon } from './icons'

export interface ToastOptions {
  message: string
  kind?: 'ok' | 'warn' | 'err'
  /** One thing to do about it: Undo, Try again. */
  action?: { label: string; run: () => void | Promise<void> }
  /** How long it stays, in ms. A failure stays until it is dismissed. */
  duration?: number
  /** Runs once it goes, by time, by its close button or by its action. */
  onDismiss?: () => void
}

interface Toast extends ToastOptions {
  id: number
}

export interface Toaster {
  show: (options: ToastOptions) => number
  dismiss: (id: number) => void
}

const ToastContext = createContext<Toaster | null>(null)

/** Long enough to read a sentence and reach Undo; a failure waits for you. */
const LIFETIME = { plain: 5000, withAction: 9000 }

/** How long Undo stays on offer after a remove or a move. */
export const UNDO_WINDOW = 8000

/**
 * What just happened, at the edge of the screen, with one action. For news
 * that outlives the screen it came from — a move with its Undo, a failure in
 * the background — not for a form's own errors, which stay beside the form.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)
  const goodbyes = useRef(new Map<number, () => void>())

  const dismiss = useCallback((id: number) => {
    const goodbye = goodbyes.current.get(id)
    goodbyes.current.delete(id)
    setToasts((all) => all.filter((toast) => toast.id !== id))
    goodbye?.()
  }, [])
  const show = useCallback((options: ToastOptions) => {
    const id = nextId.current++
    if (options.onDismiss) goodbyes.current.set(id, options.onDismiss)
    setToasts((all) => [...all, { ...options, id }])
    return id
  }, [])

  const toaster = useMemo(() => ({ show, dismiss }), [show, dismiss])

  return (
    <ToastContext.Provider value={toaster}>
      {children}
      <div className="toasts" role="region" aria-label="Notifications">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} dismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

function ToastItem({ toast, dismiss }: { toast: Toast; dismiss: (id: number) => void }) {
  const onDismiss = useCallback(() => dismiss(toast.id), [dismiss, toast.id])
  const [held, setHeld] = useState(false)
  const [running, setRunning] = useState(false)
  const kind = toast.kind ?? 'ok'
  const lifetime = toast.duration ?? (kind === 'err' ? Infinity : toast.action ? LIFETIME.withAction : LIFETIME.plain)

  // Paused while the pointer or the focus is on it, so Undo can't vanish
  // from under the hand reaching for it.
  useEffect(() => {
    if (held || running || !Number.isFinite(lifetime)) return
    const timer = window.setTimeout(onDismiss, lifetime)
    return () => window.clearTimeout(timer)
  }, [held, running, lifetime, onDismiss])

  async function act() {
    if (!toast.action) return
    setRunning(true)
    // The action reports its own failure (Undo shows a toast); this only
    // keeps a throw from going unhandled.
    await Promise.resolve()
      .then(toast.action.run)
      .catch(() => undefined)
    onDismiss()
  }

  return (
    <div
      className={`toast toast-${kind}`}
      role={kind === 'err' ? 'alert' : 'status'}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span className={`dot ${kind === 'err' ? 'dot-danger' : kind === 'warn' ? 'dot-warn' : ''}`} aria-hidden="true" />
      <p className="toast-message">{toast.message}</p>
      {toast.action && (
        <button type="button" className="btn btn-outline btn-sm" onClick={() => void act()} disabled={running}>
          {running ? 'Working…' : toast.action.label}
        </button>
      )}
      <button type="button" className="icon-btn" aria-label="Dismiss" onClick={onDismiss}>
        <CloseIcon size={16} />
      </button>
    </div>
  )
}

/**
 * Undo for a run of moves: each move replaces the last one's toast, and Undo
 * goes back to the order before the first of them. The toast goes when the
 * component does, since its Undo acts on what that component shows.
 */
export function useMoveUndo() {
  const toast = useToast()
  const run = useRef<{ id: number; before: unknown } | null>(null)

  useEffect(() => {
    const { dismiss } = toast
    return () => {
      if (run.current) dismiss(run.current.id)
    }
  }, [toast])

  const offer = useCallback(
    <T,>(message: string, before: T, undo: (before: T) => void) => {
      const previous = run.current
      const original = (previous ? previous.before : before) as T
      run.current = null
      if (previous) toast.dismiss(previous.id)
      const id = toast.show({
        message,
        action: {
          label: 'Undo',
          run: () => {
            run.current = null
            undo(original)
          },
        },
        duration: UNDO_WINDOW,
        onDismiss: () => {
          if (run.current?.id === id) run.current = null
        },
      })
      run.current = { id, before: original }
    },
    [toast],
  )

  // After an add, a remove or a restore the order to go back to no longer
  // names every item, so its Undo goes.
  const clear = useCallback(() => {
    const previous = run.current
    run.current = null
    if (previous) toast.dismiss(previous.id)
  }, [toast])

  return useMemo(() => ({ offer, clear }), [offer, clear])
}

/**
 * Undo for a language filled from the source. It goes with the form it was
 * made in, or once `clear` says that form holds other text: a reload over a
 * conflict, another post.
 */
export function useCopyUndo() {
  const toast = useToast()
  const shown = useRef<number | null>(null)

  const clear = useCallback(() => {
    if (shown.current !== null) toast.dismiss(shown.current)
    shown.current = null
  }, [toast])
  useEffect(() => clear, [clear])

  const offer = useCallback(
    (into: string, from: string, undo?: () => void) => {
      clear()
      shown.current = toast.show({
        message: `The ${into.toUpperCase()} fields now hold the ${from.toUpperCase()} text.`,
        action: undo && { label: 'Undo', run: undo },
        duration: UNDO_WINDOW,
      })
    },
    [toast, clear],
  )

  return useMemo(() => ({ offer, clear }), [offer, clear])
}

export function useToast(): Toaster {
  const toaster = useContext(ToastContext)
  if (!toaster) throw new Error('useToast outside a ToastProvider')
  return toaster
}

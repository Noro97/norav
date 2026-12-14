'use client'

import { useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Dialog } from './Dialog'
import { ConfirmContext, type Confirm, type ConfirmOptions } from './confirm-context'

export type { Confirm, ConfirmOptions } from './confirm-context'

interface Pending {
  options: ConfirmOptions
  resolve: (answer: boolean) => void
}

/**
 * The admin's own "are you sure?", in place of the browser's: it says what
 * will happen in the admin's words and type, and it can be answered with the
 * keyboard. One question at a time; a second waits for the first.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Pending[]>([])
  const queueRef = useRef<Pending[]>([])

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise<boolean>((resolve) => {
        queueRef.current = [...queueRef.current, { options, resolve }]
        setQueue(queueRef.current)
      }),
    [],
  )

  const answer = useCallback((value: boolean) => {
    const [head, ...rest] = queueRef.current
    if (!head) return
    queueRef.current = rest
    setQueue(rest)
    head.resolve(value)
  }, [])

  const current = queue[0]

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {current && <ConfirmDialog key={queue.length} options={current.options} onAnswer={answer} />}
    </ConfirmContext.Provider>
  )
}

function ConfirmDialog({ options, onAnswer }: { options: ConfirmOptions; onAnswer: (value: boolean) => void }) {
  const { title, body, confirmLabel, cancelLabel = 'Cancel', danger } = options
  return (
    <Dialog
      title={title}
      onClose={() => onAnswer(false)}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={() => onAnswer(false)} data-autofocus={danger || undefined}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => onAnswer(true)}
            data-autofocus={danger ? undefined : true}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      {body && <div className="muted m-0">{body}</div>}
    </Dialog>
  )
}

/** Asks a yes-or-no question in a dialog and resolves to the answer. */
export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext)
  if (!confirm) throw new Error('useConfirm outside a ConfirmProvider')
  return confirm
}

'use client'

import { useCallback, useRef, useState, type ReactNode } from 'react'
import { Dialog } from '../ui/Dialog'

/**
 * The library's "are you sure?", until the admin-wide one (A1's `useConfirm`
 * in `components/ui/confirm.tsx`) is on main. Same options and the same
 * promise, so moving over is an import and dropping `dialog`.
 */
export interface ConfirmOptions {
  title: string
  body?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
}

export type Confirm = (options: ConfirmOptions) => Promise<boolean>

export function useMediaConfirm(): { confirm: Confirm; dialog: ReactNode } {
  const [pending, setPending] = useState<ConfirmOptions | null>(null)
  const resolveRef = useRef<((answer: boolean) => void) | null>(null)

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise<boolean>((resolve) => {
        resolveRef.current?.(false)
        resolveRef.current = resolve
        setPending(options)
      }),
    [],
  )

  const answer = (value: boolean) => {
    resolveRef.current?.(value)
    resolveRef.current = null
    setPending(null)
  }

  const dialog = pending && (
    <Dialog
      title={pending.title}
      onClose={() => answer(false)}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={() => answer(false)}>
            {pending.cancelLabel ?? 'Cancel'}
          </button>
          <button
            type="button"
            className={`btn ${pending.danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => answer(true)}
          >
            {pending.confirmLabel}
          </button>
        </>
      }
    >
      {pending.body && <div className="grid gap-3 text-body-small text-tertiary-muted">{pending.body}</div>}
    </Dialog>
  )

  return { confirm, dialog }
}

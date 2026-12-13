'use client'

import { useCallback, useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CloseIcon } from './icons'

/**
 * Which dialogs are open, innermost last. A dialog opened from a dialog (the
 * media picker from an entry's form) answers Escape and keeps Tab alone; the
 * one under it waits.
 */
const open: symbol[] = []

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface DialogProps {
  title: ReactNode
  /** A line under the title: what this is about, in a sentence. */
  subtitle?: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** Wider, for lists that compare two things. */
  wide?: boolean
  /** Slides in from the right and keeps the screen beside it in view. */
  drawer?: boolean
}

/**
 * A dialog that behaves like one: Escape closes it, Tab stays inside, focus
 * starts in the body and goes back where it came from. Rendered into the body
 * so no sticky bar or scroll box clips it.
 */
export function Dialog({ title, subtitle, onClose, children, footer, wide, drawer }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  // Read through a ref: callers pass `() => setX(null)`, and a new identity on
  // every render must not re-run the effect and steal focus back.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  const focusables = useCallback(
    () => Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []),
    [],
  )

  useEffect(() => {
    const token = Symbol('dialog')
    open.push(token)
    const isInnermost = () => open[open.length - 1] === token
    const returnFocusTo = document.activeElement as HTMLElement | null
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'

    // The body's first control, not the close button: a dialog opens on the
    // field you came to fill in.
    const first = bodyRef.current?.querySelector<HTMLElement>(FOCUSABLE) ?? focusables()[0]
    first?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (!isInnermost()) return
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) return
      const head = items[0]!
      const tail = items[items.length - 1]!
      if (event.shiftKey && document.activeElement === head) {
        event.preventDefault()
        tail.focus()
      } else if (!event.shiftKey && document.activeElement === tail) {
        event.preventDefault()
        head.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      const at = open.indexOf(token)
      if (at !== -1) open.splice(at, 1)
      if (open.length === 0) document.body.style.overflow = overflow
      returnFocusTo?.focus()
    }
  }, [focusables])

  return createPortal(
    <div
      className={`scrim${drawer ? ' scrim-drawer' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        className={`dialog${wide ? ' dialog-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="dialog-head">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="dialog-title">
              {title}
            </h2>
            {subtitle && <p className="dialog-sub">{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <CloseIcon size={18} />
          </button>
        </div>
        <div ref={bodyRef} className="dialog-body">
          {children}
        </div>
        {footer && <div className="dialog-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

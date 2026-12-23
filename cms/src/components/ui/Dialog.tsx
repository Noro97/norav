'use client'

import { useCallback, useContext, useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ConfirmContext } from './confirm-context'
import { canTakeFocus, focusBack, focusIsLost, mainRegion } from './focus'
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
  /**
   * It holds something typed that closing would throw away. Escape, the close
   * button and a click outside then ask first; the footer's own Cancel doesn't,
   * because pressing it is the answer.
   */
  dirty?: boolean
}

/**
 * The key comes up after the dialog has closed and focus is back where it was.
 * TinyMCE's dialogs close on that keyup, so without this one press would close
 * the media picker and the image dialog that opened it.
 */
function swallowEscapeKeyup() {
  function swallow(event: KeyboardEvent) {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    window.removeEventListener('keyup', swallow, true)
  }
  window.addEventListener('keyup', swallow, true)
}

/**
 * A dialog that behaves like one: Escape closes it, Tab stays inside, focus
 * starts in the body and goes back where it came from. Rendered into the body
 * so no sticky bar or scroll box clips it.
 *
 * Focus starts on an element marked `data-autofocus`, else the body's first
 * control: a dialog opens on the field you came to fill in.
 */
export function Dialog({ title, subtitle, onClose, children, footer, wide, drawer, dirty }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const confirm = useContext(ConfirmContext)
  // Read through refs: callers pass `() => setX(null)`, and a new identity on
  // every render must not re-run the effect and steal focus back.
  const onCloseRef = useRef(onClose)
  const dirtyRef = useRef(dirty)
  useEffect(() => {
    onCloseRef.current = onClose
    dirtyRef.current = dirty
  }, [onClose, dirty])

  const focusables = useCallback(
    () => Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []),
    [],
  )

  const requestClose = useCallback(async () => {
    if (dirtyRef.current && confirm) {
      const discard = await confirm({
        title: 'Discard what you typed?',
        body: 'Closing this dialog throws it away.',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep editing',
        danger: true,
      })
      if (!discard) return
    }
    onCloseRef.current()
  }, [confirm])

  useEffect(() => {
    const token = Symbol('dialog')
    open.push(token)
    const isInnermost = () => open[open.length - 1] === token
    const returnFocusTo = document.activeElement as HTMLElement | null
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'

    const first =
      panelRef.current?.querySelector<HTMLElement>('[data-autofocus]') ??
      bodyRef.current?.querySelector<HTMLElement>(FOCUSABLE) ??
      focusables()[0]
    first?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (!isInnermost()) return
      if (event.key === 'Escape') {
        event.preventDefault()
        swallowEscapeKeyup()
        void requestClose()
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
      if (canTakeFocus(returnFocusTo)) {
        returnFocusTo.focus({ preventScroll: true })
        return
      }
      // The opener is disabled while the dialog's action runs, or gone with
      // it. Look again once that render has settled, and don't take focus
      // from anything that has it by then.
      requestAnimationFrame(() => {
        if (focusIsLost()) focusBack(returnFocusTo, mainRegion)
      })
    }
  }, [focusables, requestClose])

  return createPortal(
    <div
      className={`scrim${drawer ? ' scrim-drawer' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) void requestClose()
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
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => void requestClose()}>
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

'use client'

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { SplitIcon } from '../ui/icons'
import { PANEL_MIN, PREVIEW_TOGGLE_ID, togglePreview, usePreviewSettings } from './preview-settings'

export const PREVIEW_PANE_ID = 'preview-pane'

/** The form never gets narrower than this beside the preview. */
const MAIN_MIN = 420
const KEY_STEP = 24
const KEY_STEP_LARGE = 96

/**
 * A screen's work beside the preview, with a divider to drag (or move with
 * the arrow keys) between them. The width is remembered. On a screen too
 * narrow for both, the preview covers the work instead (frame.css).
 */
export function PreviewSplit({ open, panel, children }: { open: boolean; panel: ReactNode; children: ReactNode }) {
  const [settings, update] = usePreviewSettings()
  const root = useRef<HTMLDivElement>(null)
  const [dragged, setDragged] = useState<number | null>(null)

  const widest = () => Math.max(PANEL_MIN, (root.current?.getBoundingClientRect().width ?? 0) - MAIN_MIN)
  const clamp = (value: number) => Math.round(Math.min(Math.max(value, PANEL_MIN), widest()))
  const width = dragged ?? settings.width

  // The divider's upper bound, for assistive technology: measured, since it follows the window.
  const [widestSeen, setWidestSeen] = useState<number | undefined>(undefined)
  useEffect(() => {
    const node = root.current
    if (!open || !node) return
    const observer = new ResizeObserver(() => setWidestSeen(Math.max(PANEL_MIN, node.getBoundingClientRect().width - MAIN_MIN)))
    observer.observe(node)
    return () => observer.disconnect()
  }, [open])

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragged(clamp(settings.width))
  }
  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (dragged === null || !root.current) return
    setDragged(clamp(root.current.getBoundingClientRect().right - event.clientX))
  }
  function onPointerUp() {
    if (dragged !== null) update({ width: dragged })
    setDragged(null)
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP
    const next: Record<string, number> = {
      ArrowLeft: width + step,
      ArrowRight: width - step,
      Home: widest(),
      End: PANEL_MIN,
    }
    if (!(event.key in next)) return
    event.preventDefault()
    update({ width: clamp(next[event.key]!) })
  }

  return (
    <div
      ref={root}
      className="preview-split"
      data-open={open || undefined}
      data-dragging={dragged !== null || undefined}
      style={{ '--preview-width': `${width}px` } as CSSProperties}
    >
      <div className="preview-split-main">{children}</div>
      {open && (
        <>
          <div
            role="separator"
            tabIndex={0}
            className="preview-divider"
            aria-orientation="vertical"
            aria-label="Preview width"
            aria-controls={PREVIEW_PANE_ID}
            aria-valuemin={PANEL_MIN}
            aria-valuemax={widestSeen}
            aria-valuenow={width}
            title="Drag, or use the arrow keys, to change the preview’s width"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          />
          <aside id={PREVIEW_PANE_ID} className="preview-pane" aria-label="Preview">
            {panel}
          </aside>
        </>
      )}
    </div>
  )
}

/** The bar's switch for the preview beside the work. */
export function PreviewToggle({ disabled }: { disabled?: boolean }) {
  const [{ open }] = usePreviewSettings()
  return (
    <button
      id={PREVIEW_TOGGLE_ID}
      type="button"
      className="btn btn-ghost"
      aria-pressed={open}
      aria-controls={open ? PREVIEW_PANE_ID : undefined}
      disabled={disabled}
      onClick={togglePreview}
      title={open ? 'Close the preview beside the form (P)' : 'Show the page beside the form, as it updates (P)'}
    >
      <SplitIcon />
      Preview
    </button>
  )
}

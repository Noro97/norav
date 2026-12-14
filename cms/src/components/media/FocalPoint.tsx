'use client'

import { useRef, type KeyboardEvent, type PointerEvent } from 'react'

export interface Focal {
  x: number
  y: number
}

const CENTRE: Focal = { x: 0.5, y: 0.5 }
/** Held inside the picture, to a tenth of a percent, so steps of 1% don't gather float noise. */
const clamp = (share: number) => Math.round(Math.min(1, Math.max(0, share)) * 1000) / 1000
const percent = (share: number) => `${Math.round(share * 100)}%`

/** The frames the site crops pictures to, so the choice can be judged where it matters. */
const CROPS: { label: string; ratio: string }[] = [
  { label: 'Square', ratio: '1 / 1' },
  { label: 'Card', ratio: '16 / 10' },
  { label: 'Share', ratio: '1200 / 630' },
  { label: 'Tall', ratio: '3 / 4' },
]

/**
 * The point of a picture every crop keeps in frame. Click or drag on the
 * picture; arrow keys move it by 1%, with Shift by 10%. The crops below show
 * what the site's cards, tiles and share image will keep.
 */
export function FocalPoint({
  src,
  value,
  onChange,
  disabled,
}: {
  src: string
  value: Focal | null
  onChange: (next: Focal | null) => void
  disabled?: boolean
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const point = value ?? CENTRE
  const position = `${percent(point.x)} ${percent(point.y)}`

  function pick(event: PointerEvent<HTMLDivElement>) {
    if (disabled) return
    const rect = frameRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return
    onChange({ x: clamp((event.clientX - rect.left) / rect.width), y: clamp((event.clientY - rect.top) / rect.height) })
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 0.1 : 0.01
    const moves: Record<string, Focal> = {
      ArrowLeft: { x: point.x - step, y: point.y },
      ArrowRight: { x: point.x + step, y: point.y },
      ArrowUp: { x: point.x, y: point.y - step },
      ArrowDown: { x: point.x, y: point.y + step },
    }
    const next = moves[event.key]
    if (!next || disabled) return
    event.preventDefault()
    onChange({ x: clamp(next.x), y: clamp(next.y) })
  }

  return (
    <div className="grid gap-3">
      <div
        ref={frameRef}
        className="focal-frame"
        // An application region, so a screen reader passes the arrow keys through rather than reading on.
        role="application"
        aria-roledescription="focal point picker"
        tabIndex={disabled ? -1 : 0}
        aria-label={`Focal point, ${percent(point.x)} from the left and ${percent(point.y)} from the top. Click the picture, or use the arrow keys.`}
        aria-disabled={disabled || undefined}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          pick(event)
        }}
        onPointerMove={(event) => {
          if (event.buttons === 1) pick(event)
        }}
        onKeyDown={onKeyDown}
      >
        <img src={src} alt="" draggable={false} />
        <span
          className="focal-mark"
          data-set={value ? 'true' : 'false'}
          style={{ left: percent(point.x), top: percent(point.y) }}
          aria-hidden="true"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="mono faint text-caption" aria-live="polite">
          {value ? `Focus ${percent(point.x)} × ${percent(point.y)}` : 'No focal point: crops keep the centre'}
        </span>
        {value && !disabled && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>
            Back to the centre
          </button>
        )}
      </div>
      <ul className="focal-crops" aria-label="How crops keep it">
        {CROPS.map((crop) => (
          <li key={crop.label}>
            <span className="focal-crop" style={{ aspectRatio: crop.ratio }}>
              <img src={src} alt="" style={{ objectPosition: position }} />
            </span>
            <span className="mono faint" style={{ fontSize: '0.6875rem' }}>
              {crop.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

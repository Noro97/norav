import type { ReactNode } from 'react'

/*
 * What a blueprint is drawn with. It keeps the demo's frame and panels, the classes in
 * ./layout.ts, and draws what goes in them as outlines and bars, at the size the demo's
 * own controls and words take, so the demo lands on it exactly.
 */

/** A control's edge: a button, a field, a tile. */
export const OUTLINE = 'border border-dashed border-tertiary-ink/15'
/** The primary action's edge, in the accent the demo's button has. */
export const ACTION = 'border border-dashed border-primary-500/30'

/**
 * Words as a bar: the room they take in the demo's own type and wrapping, with nothing to
 * read. `className` is the demo's type for them, block or inline as there.
 */
export function Words({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={className}>
      <span className="rounded bg-tertiary-ink/5">
        <span className="opacity-0">{children}</span>
      </span>
    </span>
  )
}

/**
 * A status dot, drawn as a ring. It shrinks in a crowded row, as the demo's dots do, unless `className` says `shrink-0`.
 * The ring is a child: flex shrinks an item by its size inside the border, so a bordered dot would give up less room than the demo's.
 */
export function Dot({ className = 'w-3 h-3' }: { className?: string }) {
  return (
    <span className={`${className} relative block`}>
      <span className={`absolute inset-0 rounded-full ${OUTLINE}`} />
    </span>
  )
}

/** The three dots a demo's window opens with, its name, and whatever the demo puts after it. */
export function WindowBar({ name, children }: { name: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-2">
      <Dot />
      <Dot />
      <Dot />
      <Words className="ml-3 font-mono text-caption">{name}</Words>
      {children}
    </div>
  )
}

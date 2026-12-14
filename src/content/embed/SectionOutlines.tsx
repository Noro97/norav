import { useEffect, useRef } from 'react'

/**
 * Click-to-edit's marks: an outline and the block's name on the section under
 * the pointer (in the page editor only), a stronger one on the section the CMS
 * has open, scrolled to when the CMS picks it and when the frame changes
 * width. The scroll is instant: a smooth one would land short of a section
 * the late widgets pushed down. Drawn above the page with pointer events off,
 * and placed every frame from the section's own boxes, so a section that grows
 * as it is typed into, or loads late, keeps its outline.
 *
 * Inline styles only: the site has one stylesheet for every page, and nothing
 * here may add to it.
 */

/** Where a block is: its type, for its name, and its page, for the CMS. */
export interface BlockPlace {
  type: string
  page: string
}

interface SectionOutlinesProps {
  labels: Record<string, string>
  places: Map<string, BlockPlace>
  selected: string | null
  /** How far the CMS shrinks the frame: lines and labels grow by as much, to keep their size on screen. */
  scale: number
  /** A click picks a section (the page editor): sections mark the pointer. Elsewhere only the selected one is marked. */
  editable: boolean
}

/** Space kept above a section scrolled to, and the edge a section must cross to count as on screen. */
const MARGIN = 24
const ON_SCREEN = 64
/**
 * How long the open section is kept on screen after it is picked or the frame
 * changes width, while late widgets and images reflow the page above it. The
 * reader's own scrolling ends it sooner.
 */
const SETTLE = 2500

const ACCENT = 'var(--color-primary-500, #ff6a4d)'

const BOX = {
  position: 'fixed',
  top: 0,
  left: 0,
  zIndex: 2147483000,
  pointerEvents: 'none',
  display: 'none',
  borderRadius: 4,
} as const

/** The label's height on screen, for keeping it inside the frame. */
const CHIP_HEIGHT = 22

function chip(unit: number) {
  return {
    position: 'absolute',
    left: -2 * unit,
    bottom: '100%',
    padding: `${3 * unit}px ${8 * unit}px`,
    borderRadius: `${4 * unit}px ${4 * unit}px ${4 * unit}px 0`,
    font: `600 ${11 * unit}px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace`,
    letterSpacing: '0.04em',
    whiteSpace: 'nowrap',
    color: 'var(--color-background, #0f131e)',
    background: ACCENT,
  } as const
}

/** Every element the section draws is clickable, and says so. */
const POINTER = '[data-block], [data-block] * { cursor: pointer !important; }'

/** Where the page shows below its fixed header. */
function underHeader(): number {
  return Math.max(0, document.querySelector('header[data-surface="chrome"]')?.getBoundingClientRect().bottom ?? 0)
}

function sectionOf(id: string | null): Element | null {
  return id ? document.querySelector(`[data-block="${CSS.escape(id)}"]`) : null
}

/** The box around what a section draws. Its wrapper is `display: contents` and has none of its own. */
function boxOf(section: Element): DOMRect | null {
  const range = document.createRange()
  range.selectNodeContents(section)
  const box = range.getBoundingClientRect()
  return box.width > 0 && box.height > 0 ? box : null
}

/** What a mark was last drawn as: a frame that would draw the same writes nothing. */
const drawn = new WeakMap<HTMLDivElement, string>()

function place(mark: HTMLDivElement | null, box: DOMRect | null, label: string, unit: number) {
  if (!mark) return
  const key = box ? `${box.left} ${box.top} ${box.width} ${box.height} ${label} ${unit}` : ''
  if (drawn.get(mark) === key) return
  drawn.set(mark, key)
  if (!box) {
    mark.style.display = 'none'
    return
  }
  mark.style.display = 'block'
  mark.style.transform = `translate(${box.left}px, ${box.top}px)`
  mark.style.width = `${box.width}px`
  mark.style.height = `${box.height}px`
  const chip = mark.firstElementChild as HTMLElement | null
  if (!chip) return
  if (chip.textContent !== label) chip.textContent = label
  // Kept on screen: inside the top of a section taller than the frame, under the top edge for the first one.
  const tall = CHIP_HEIGHT * unit
  chip.style.transform = box.top < tall ? `translateY(${Math.min(box.height - tall, tall - box.top)}px)` : ''
}

export function SectionOutlines({ labels, places, selected, scale, editable }: SectionOutlinesProps) {
  const unit = 1 / scale
  const hoverMark = useRef<HTMLDivElement>(null)
  const selectedMark = useRef<HTMLDivElement>(null)
  const hovered = useRef<Element | null>(null)
  const settleUntil = useRef(0)
  const latest = useRef({ labels, places, selected, unit, editable })

  useEffect(() => {
    latest.current = { labels, places, selected, unit, editable }
  }, [labels, places, selected, unit, editable])

  useEffect(() => {
    settleUntil.current = selected === null ? 0 : performance.now() + SETTLE
  }, [selected])

  useEffect(() => {
    const labelOf = (section: Element | null) => {
      const type = latest.current.places.get(section?.getAttribute('data-block') ?? '')?.type ?? ''
      return latest.current.labels[type] ?? type
    }
    let frame = 0
    // Every box is read before anything is written, so a frame lays the page out once.
    const paint = () => {
      const chosen = sectionOf(latest.current.selected)
      const pointed = hovered.current === chosen ? null : hovered.current
      const { unit: size } = latest.current
      const chosenBox = chosen ? boxOf(chosen) : null
      const pointedBox = pointed ? boxOf(pointed) : null
      const settling = chosenBox && performance.now() < settleUntil.current
      const top = settling ? underHeader() : 0
      place(selectedMark.current, chosenBox, labelOf(chosen), size)
      place(hoverMark.current, pointedBox, labelOf(pointed), size)
      // A section the reader can already see stays where it is: it was probably just clicked.
      if (settling && (chosenBox.bottom < top + ON_SCREEN || chosenBox.top > window.innerHeight - ON_SCREEN)) {
        window.scrollTo({ top: window.scrollY + chosenBox.top - top - MARGIN, behavior: 'instant' })
      }
      frame = window.requestAnimationFrame(paint)
    }
    frame = window.requestAnimationFrame(paint)

    const onMove = (event: PointerEvent) => {
      const section = event.target instanceof Element ? event.target.closest('[data-block]') : null
      hovered.current = latest.current.editable ? section : null
    }
    const onOut = (event: PointerEvent) => {
      if (!event.relatedTarget) hovered.current = null
    }
    // Another device's width reflows the page: back to the open section if it went off screen.
    const onResize = () => {
      if (latest.current.selected) settleUntil.current = performance.now() + SETTLE
    }
    const onReaderScroll = () => {
      settleUntil.current = 0
    }
    const reader = ['wheel', 'touchmove', 'keydown'] as const
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerout', onOut)
    window.addEventListener('resize', onResize)
    for (const kind of reader) window.addEventListener(kind, onReaderScroll, { passive: true })
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerout', onOut)
      window.removeEventListener('resize', onResize)
      for (const kind of reader) window.removeEventListener(kind, onReaderScroll)
    }
  }, [])

  return (
    <>
      {editable && <style>{POINTER}</style>}
      <div ref={hoverMark} aria-hidden="true" style={{ ...BOX, outline: `${unit}px dashed ${ACCENT}`, outlineOffset: -unit }}>
        <span style={{ ...chip(unit), opacity: 0.85 }} />
      </div>
      <div
        ref={selectedMark}
        aria-hidden="true"
        style={{
          ...BOX,
          outline: `${2 * unit}px solid ${ACCENT}`,
          outlineOffset: -2 * unit,
          boxShadow: `0 0 0 ${4 * unit}px color-mix(in srgb, ${ACCENT} 18%, transparent)`,
        }}
      >
        <span style={chip(unit)} />
      </div>
    </>
  )
}

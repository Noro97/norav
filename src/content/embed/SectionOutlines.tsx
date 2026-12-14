import { useEffect, useRef } from 'react'

/**
 * Click-to-edit's marks: an outline and the block's name on the section under
 * the pointer, a stronger one on the section the CMS has open, scrolled to
 * when the CMS picks it. Drawn above the page with pointer events off, and
 * placed every frame from the section's own boxes, so a section that grows as
 * it is typed into, or loads late, keeps its outline.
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
}

/** Space kept above a section scrolled to, and the edge a section must cross to count as on screen. */
const MARGIN = 24
const ON_SCREEN = 64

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

const CHIP = {
  position: 'absolute',
  left: -2,
  bottom: '100%',
  padding: '3px 8px',
  borderRadius: '4px 4px 4px 0',
  font: '600 11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace',
  letterSpacing: '0.04em',
  whiteSpace: 'nowrap',
  color: 'var(--color-background, #0f131e)',
  background: ACCENT,
} as const

/** Every element the section draws is clickable, and says so. */
const POINTER = '[data-block], [data-block] * { cursor: pointer !important; }'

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

function place(mark: HTMLDivElement | null, section: Element | null, label: string) {
  if (!mark) return
  const box = section ? boxOf(section) : null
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
  chip.style.transform = box.top < 22 ? `translateY(${Math.min(box.height - 22, 22 - box.top)}px)` : ''
}

export function SectionOutlines({ labels, places, selected }: SectionOutlinesProps) {
  const hoverMark = useRef<HTMLDivElement>(null)
  const selectedMark = useRef<HTMLDivElement>(null)
  const hovered = useRef<Element | null>(null)
  const pendingScroll = useRef(false)
  const latest = useRef({ labels, places, selected })

  useEffect(() => {
    latest.current = { labels, places, selected }
  }, [labels, places, selected])

  useEffect(() => {
    pendingScroll.current = selected !== null
  }, [selected])

  useEffect(() => {
    const labelOf = (section: Element | null) => {
      const type = latest.current.places.get(section?.getAttribute('data-block') ?? '')?.type ?? ''
      return latest.current.labels[type] ?? type
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    const paint = () => {
      const chosen = sectionOf(latest.current.selected)
      place(selectedMark.current, chosen, labelOf(chosen))
      place(hoverMark.current, hovered.current === chosen ? null : hovered.current, labelOf(hovered.current))
      const box = pendingScroll.current && chosen ? boxOf(chosen) : null
      if (box) {
        pendingScroll.current = false
        // A section the reader can already see stays where it is: it was probably just clicked.
        if (box.bottom < ON_SCREEN || box.top > window.innerHeight - ON_SCREEN) {
          window.scrollTo({ top: window.scrollY + box.top - MARGIN, behavior: reduced.matches ? 'auto' : 'smooth' })
        }
      }
      frame = window.requestAnimationFrame(paint)
    }
    frame = window.requestAnimationFrame(paint)

    const onMove = (event: PointerEvent) => {
      hovered.current = event.target instanceof Element ? event.target.closest('[data-block]') : null
    }
    const onOut = (event: PointerEvent) => {
      if (!event.relatedTarget) hovered.current = null
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerout', onOut)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerout', onOut)
    }
  }, [])

  return (
    <>
      <style>{POINTER}</style>
      <div ref={hoverMark} aria-hidden="true" style={{ ...BOX, outline: `1px dashed ${ACCENT}`, outlineOffset: -1 }}>
        <span style={{ ...CHIP, opacity: 0.85 }} />
      </div>
      <div
        ref={selectedMark}
        aria-hidden="true"
        style={{ ...BOX, outline: `2px solid ${ACCENT}`, outlineOffset: -2, boxShadow: `0 0 0 4px color-mix(in srgb, ${ACCENT} 18%, transparent)` }}
      >
        <span style={CHIP} />
      </div>
    </>
  )
}

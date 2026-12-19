import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'

/** About as long as a smooth scroll takes: arrow presses inside it add up rather than repeat. */
const AIM_MS = 700

/** Where the list scrolls to put a slide at the column's left edge, as the first one starts. */
function offsetOf(list: HTMLElement, index: number): number {
  const slides = list.children
  const first = slides[0] as HTMLElement | undefined
  const slide = slides[index] as HTMLElement | undefined
  return first && slide ? slide.offsetLeft - first.offsetLeft : 0
}

/** The slide at the column's left edge, or the last one once the list can scroll no further. */
function currentOf(list: HTMLElement): number {
  const count = list.children.length
  const overflows = list.scrollWidth > list.clientWidth
  if (overflows && list.scrollLeft >= list.scrollWidth - list.clientWidth - 2) return count - 1
  let nearest = 0
  for (let index = 1; index < count; index += 1) {
    const distance = Math.abs(offsetOf(list, index) - list.scrollLeft)
    if (distance < Math.abs(offsetOf(list, nearest) - list.scrollLeft)) nearest = index
  }
  return nearest
}

/** Which slide is at the column's edge, read as the list scrolls, once a frame. */
function useCurrent(track: RefObject<HTMLUListElement | null>): number {
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    const list = track.current
    if (!list) return
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        setCurrent(currentOf(list))
      })
    }
    list.addEventListener('scroll', onScroll, { passive: true })
    // A browser that kept the list's place across a reload shows it before any scroll.
    onScroll()
    return () => {
      list.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [track])
  return current
}

/**
 * A list that scrolls sideways and snaps by itself: which slide is at the edge, and a way to
 * another one for arrows, dots and the arrow keys. A finger and a trackpad need none of it.
 */
export function useSnapTrack(count: number) {
  const reduced = useReducedMotion()
  const track = useRef<HTMLUListElement>(null)
  const current = useCurrent(track)
  // Where the last press sent the list, while it is still on its way there.
  const aim = useRef<{ index: number; timer: number } | null>(null)
  useEffect(() => () => window.clearTimeout(aim.current?.timer), [])

  const goTo = (index: number) => {
    const list = track.current
    if (!list || typeof list.scrollTo !== 'function') return
    const to = Math.min(count - 1, Math.max(0, index))
    window.clearTimeout(aim.current?.timer)
    aim.current = { index: to, timer: window.setTimeout(() => (aim.current = null), AIM_MS) }
    list.scrollTo({ left: offsetOf(list, to), behavior: reduced ? 'auto' : 'smooth' })
  }
  const step = (direction: 1 | -1) => goTo((aim.current?.index ?? current) + direction)

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    // Alt or Cmd with an arrow is the browser's back and forward.
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    step(event.key === 'ArrowRight' ? 1 : -1)
  }

  return { track, current, goTo, step, onKeyDown }
}

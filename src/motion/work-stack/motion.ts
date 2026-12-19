import type { MotionHandle, MotionMode } from '@/motion/types'
import { looksAt, placesIn, type SlotPlace } from './geometry'

const STILL: MotionHandle = { play() {}, pause() {}, stop() {} }

/**
 * The stack's depth: as a card is covered it eases back and darkens, and a card coming up settles
 * from a close view of its picture to the whole of it. It follows the scroll and nothing else, so it
 * has no clock. Without it the cards still dock over one another, flat.
 */
export function start(root: HTMLElement, { mode }: { mode: MotionMode }): MotionHandle {
  const list = root.querySelector<HTMLElement>('[data-layout="cards"]')
  if (mode !== 'full' || !list) return STILL

  const cards = [...list.children].map((slot) => ({
    card: slot.querySelector<HTMLElement>('.work-sheet'),
    shade: slot.querySelector<HTMLElement>('.work-shade'),
    picture: slot.querySelector<HTMLElement>('.work-shot img'),
    // A picture already in view when the motion arrives stays as it is rather than jump closer.
    zooms: slot.getBoundingClientRect().top >= window.innerHeight,
  }))
  let places: SlotPlace[] = []
  let frame = 0
  let listening: AbortController | undefined

  const draw = () => {
    frame = 0
    const looks = looksAt(-list.getBoundingClientRect().top, places)
    cards.forEach(({ card, shade, picture, zooms }, index) => {
      const look = looks[index]
      if (!look) return
      if (card) card.style.transform = look.scale < 1 ? `scale(${look.scale})` : ''
      if (shade) shade.style.opacity = look.shade > 0 ? `${look.shade}` : ''
      if (picture && zooms) picture.style.transform = look.zoom > 1 ? `scale(${look.zoom})` : ''
    })
  }
  const request = () => {
    frame ||= requestAnimationFrame(draw)
  }
  const measure = () => {
    places = placesIn(list)
    request()
  }
  const observer = new ResizeObserver(measure)

  const pause = () => {
    listening?.abort()
    listening = undefined
    observer.disconnect()
    cancelAnimationFrame(frame)
    frame = 0
  }

  return {
    play: () => {
      if (listening) return
      listening = new AbortController()
      const { signal } = listening
      window.addEventListener('scroll', request, { passive: true, signal })
      window.addEventListener('resize', measure, { signal })
      observer.observe(list)
      measure()
    },
    pause,
    stop: () => {
      pause()
      for (const { card, shade, picture } of cards) {
        card?.style.removeProperty('transform')
        shade?.style.removeProperty('opacity')
        picture?.style.removeProperty('transform')
      }
    },
  }
}

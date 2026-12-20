import type { MotionHandle, MotionModule } from '../types'

/** How fast the belt runs on its own, in pixels a second, to the left. */
const PACE = -38
/** How long it takes to come back to its pace, or to a stop, in seconds. */
const EASE = 0.45
/** The longest step between two frames, so a tab that was away doesn't jump. */
const LONGEST_STEP = 0.05
/** How far a pointer goes before it is pulling the belt rather than pressing a card. A finger shakes more. */
const SLACK = 6
const TOUCH_SLACK = 10
/** A wheel that counts in lines, as Firefox does for a mouse: one line, in pixels. */
const LINE = 16
/** The fastest a throw sends it. */
const FASTEST = 2400
/** How far a card at the edge of the screen hangs below the middle one, and turns with it. */
const SAG = 34
const TURN = 3.5

/** Where a card stands that starts at `origin`, after the belt has run `offset`: one card's width before the edge, or on. */
export function placeOf(origin: number, offset: number, step: number, length: number): number {
  return ((((origin + offset + step) % length) + length) % length) - step
}

/** How a card hangs whose middle is `across` the belt, 0 at the left edge and 1 at the right. */
export function hangOf(across: number): { drop: number; turn: number } {
  const side = Math.max(-1.2, Math.min(1.2, across * 2 - 1))
  return { drop: side * side * SAG, turn: side * TURN }
}

const still: MotionHandle = { play() {}, pause() {}, stop() {} }

/**
 * Moves the Lab's belt of cards (LabCarousel) without end. Each card goes round on its own, so there
 * are no copies: the HTML's links are the only ones. A hand can pull it, throw it or scroll it
 * sideways; pointing at it or focusing a card holds it, and so does pulling it with a finger. The gentle form leaves the row as the page
 * came, which scrolls.
 */
export const start: MotionModule['start'] = (root, { mode }) => {
  const belt = root.querySelector<HTMLElement>('[data-belt]')
  if (!belt || mode === 'gentle') return still
  const cards = [...belt.children].filter((child): child is HTMLElement => child instanceof HTMLElement)
  // Too few cards to go round would leave a hole: the row stays a row.
  if (cards.length < 2 || belt.scrollWidth < belt.clientWidth + 2 * cards[0]!.offsetWidth) return still

  const listeners = new AbortController()
  const { signal } = listeners
  let origins: number[] = []
  let step = 0
  let length = 0
  let width = 0
  let size = 0
  /** How far the cards have come from a level row to their arc, 0 to 1. */
  let hung = 0
  let offset = -belt.scrollLeft
  let speed = 0
  let frame = 0
  let last: number | undefined
  // The pointer may be there already, resting where the belt starts.
  let pointed = matchMedia('(hover: hover)').matches && belt.matches(':hover')
  let pull: { id: number; from: number; at: number; time: number; pulling: boolean } | undefined
  let pulled = false
  /** A finger has no way to hold the belt by pointing, so the belt stays where a finger leaves it until it's next on screen. */
  let left = false

  const measure = () => {
    origins = cards.map((card) => card.offsetLeft)
    step = origins[1]! - origins[0]!
    length = step * cards.length
    width = belt.clientWidth
    size = cards[0]!.offsetWidth
  }
  const draw = () => {
    cards.forEach((card, index) => {
      const origin = origins[index]!
      const place = placeOf(origin, offset, step, length)
      const { drop, turn } = hangOf((place + size / 2) / width)
      card.style.transform = `translate3d(${(place - origin).toFixed(2)}px, ${(drop * hung).toFixed(2)}px, 0) rotate(${(turn * hung).toFixed(2)}deg)`
    })
  }
  const focused = () => belt.querySelector<HTMLElement>('a:focus-visible')
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    const seconds = Math.min(LONGEST_STEP, (now - (last ?? now)) / 1000)
    last = now
    if (pull?.pulling) return
    const eased = 1 - Math.exp(-seconds / EASE)
    const pace = pointed || left || pull || focused() ? 0 : PACE
    speed += (pace - speed) * eased
    if (Math.abs(speed) < 0.5 && hung > 0.999) return
    hung += (1 - hung) * eased
    offset += speed * seconds
    draw()
  }

  const on = <K extends keyof HTMLElementEventMap>(type: K, listener: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) =>
    belt.addEventListener(type, listener, { ...options, signal })

  // A finger leaves no pointer behind, so only a mouse or a pen holds the belt by pointing.
  on('pointerenter', (event) => { pointed = event.pointerType !== 'touch' })
  on('pointerleave', () => { pointed = false })
  on('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return
    pulled = false
    pull = { id: event.pointerId, from: event.clientX, at: event.clientX, time: event.timeStamp, pulling: false }
  })
  on('pointermove', (event) => {
    if (pull?.id !== event.pointerId) return
    if (!pull.pulling && Math.abs(event.clientX - pull.from) < (event.pointerType === 'touch' ? TOUCH_SLACK : SLACK)) return
    if (!pull.pulling) {
      belt.setPointerCapture(event.pointerId)
      belt.dataset.pulled = ''
      pulled = true
    }
    const moved = event.clientX - pull.at
    const seconds = Math.max(1, event.timeStamp - pull.time) / 1000
    speed += (Math.max(-FASTEST, Math.min(FASTEST, moved / seconds)) - speed) * 0.4
    offset += moved
    pull = { ...pull, at: event.clientX, time: event.timeStamp, pulling: true }
    draw()
  })
  const release = (event: PointerEvent) => {
    if (pull?.id !== event.pointerId) return
    // A hand that stopped before it let go throws nothing.
    if (pull.pulling && event.timeStamp - pull.time > 80) speed = 0
    left = pull.pulling && event.pointerType === 'touch'
    pull = undefined
    delete belt.dataset.pulled
  }
  on('pointerup', release)
  on('pointercancel', release)
  // Letting go over a card after a pull is not a press. Enter on a card is: its click has no count.
  on('click', (event) => {
    if (pulled && event.detail > 0) event.preventDefault()
    pulled = false
  }, { capture: true })
  on('dragstart', (event) => event.preventDefault())
  on('wheel', (event) => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return
    event.preventDefault()
    offset -= event.deltaX * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE : 1)
    draw()
  }, { passive: false })
  // A card reached from the keyboard comes to the middle at once: the keyboard never waits on a glide.
  on('focusin', () => {
    const index = cards.findIndex((card) => card.contains(focused()))
    if (index < 0) return
    speed = 0
    offset = (width - size) / 2 - origins[index]!
    draw()
  })

  measure()
  belt.scrollLeft = 0
  belt.dataset.moving = ''
  // Every card comes by, wherever it waits off the screen.
  belt.querySelectorAll('img').forEach((picture) => { picture.loading = 'eager' })
  draw()
  const resized = new ResizeObserver(() => { measure(); draw() })
  resized.observe(belt)

  return {
    play() {
      if (frame) return
      last = undefined
      left = false
      frame = requestAnimationFrame(tick)
    },
    pause() {
      cancelAnimationFrame(frame)
      frame = 0
    },
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
      listeners.abort()
      resized.disconnect()
      delete belt.dataset.moving
      delete belt.dataset.pulled
      cards.forEach((card) => card.style.removeProperty('transform'))
    },
  }
}

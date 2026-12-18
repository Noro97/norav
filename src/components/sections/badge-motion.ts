import { alongStrap, createLanyard, strapPath, type Point } from '@/lib/lanyard'

/** The badge is 100 units wide in its drawing and in its physics, whatever it is on the page. */
export const UNITS = 100
/** Where the strap's marks stand, up from the ring. */
export const MARKS = [28, 72, 116, 160, 204, 248] as const
/** Where the strap goes into its clamp, up from the ring. */
export const CLAMPED = 6

interface BadgeParts {
  /** Holds the badge's place in the page and never moves. */
  stage: HTMLElement
  card: HTMLElement
  /** Takes the pointer, and turns the badge over as a button does. */
  handle: HTMLElement
  /** The clamp and the ring, which follow the strap rather than the badge. */
  clamp: SVGGElement
  strap: readonly SVGPathElement[]
  marks: readonly SVGGElement[]
}

export interface BadgeMotion {
  show(side: 'front' | 'back'): void
  destroy(): void
}

/** The push it arrives with, in units a second, and the most a passing pointer gives it. */
const ARRIVAL = 260
const PASSING = 160
/** A press that travels further than this, in px, is a drag and doesn't turn the badge. */
const DRAG_PX = 6

/**
 * Hangs the badge from the top of its section and lets it be dragged, thrown and turned over
 * (owner, 2026-12-19). It writes transforms and the strap's path, and its frame loop runs only while
 * something moves on screen. Where less motion was asked for, the badge hangs still and only turns,
 * at once.
 */
export function startBadgeMotion({ stage, card, handle, clamp, strap, marks }: BadgeParts): BadgeMotion {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const listeners = new AbortController()
  const { signal } = listeners
  let scale = 1
  let lanyard = createLanyard(UNITS)
  let side: 'front' | 'back' = 'front'
  let width = 0
  let frame = 0
  let lastTime = 0
  let isOnScreen = false
  let hasArrived = false
  let press: { id: number; x: number; y: number } | undefined
  let wasDragged = false

  function measure() {
    const box = stage.getBoundingClientRect()
    const top = stage.closest('section')?.getBoundingClientRect().top ?? 0
    if (box.width === 0 || box.width === width) return
    width = box.width
    scale = width / UNITS
    // The strap is fixed at the top of the section, out of sight behind the navigation.
    lanyard = createLanyard(Math.max(UNITS / 4, (box.top - top) / scale))
    lanyard.show(side, { still: true })
    press = undefined
    delete stage.dataset['held']
    draw()
  }

  function draw() {
    const ring = lanyard.strap[lanyard.strap.length - 1]!
    const top = lanyard.strap[0]!
    const turn = lanyard.turn
    card.style.transform = `translate(${ring.x * scale}px, ${ring.y * scale}px) rotate(${lanyard.lean}rad) perspective(${width * 4}px) rotateY(${turn}rad)`
    card.dataset['side'] = Math.cos(turn) < 0 ? 'back' : 'front'
    card.style.setProperty('--sheen', (Math.sin(turn) * 90 + lanyard.lean * 60).toFixed(1))
    // Straight on past the fixed point, for a page pulled down past its top.
    const path = strapPath([{ x: top.x, y: top.y - UNITS * 4 }, ...lanyard.strap.slice(0, -1), alongStrap(lanyard.strap, CLAMPED)])
    for (const line of strap) line.setAttribute('d', path)
    const hang = alongStrap(lanyard.strap, 1)
    clamp.setAttribute('transform', `translate(${ring.x} ${ring.y}) rotate(${hang.angle})`)
    marks.forEach((mark, index) => {
      const spot = alongStrap(lanyard.strap, MARKS[index]!)
      mark.setAttribute('transform', `translate(${spot.x} ${spot.y}) rotate(${spot.angle})`)
    })
  }

  function tick(now: number) {
    const isMoving = lanyard.step((now - lastTime) / 1000)
    lastTime = now
    draw()
    frame = isOnScreen && isMoving ? requestAnimationFrame(tick) : 0
  }

  function wake() {
    if (frame || !isOnScreen || reducedMotion.matches) return
    lastTime = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function toUnits(event: PointerEvent): Point {
    const box = stage.getBoundingClientRect()
    return { x: (event.clientX - box.left - box.width / 2) / scale, y: (event.clientY - box.top) / scale }
  }

  handle.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 || !event.isPrimary) return
      wasDragged = false
      if (reducedMotion.matches) return
      press = { id: event.pointerId, x: event.clientX, y: event.clientY }
      lanyard.grab(toUnits(event))
      wake()
    },
    { signal },
  )
  // On the window, since a quick hand gets ahead of the badge.
  window.addEventListener(
    'pointermove',
    (event) => {
      if (press?.id !== event.pointerId) return
      if (!wasDragged && Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRAG_PX) {
        wasDragged = true
        stage.dataset['held'] = ''
      }
      lanyard.drag(toUnits(event))
      wake()
    },
    { signal },
  )
  const letGo = (event: PointerEvent) => {
    if (press?.id !== event.pointerId) return
    press = undefined
    delete stage.dataset['held']
    lanyard.release()
    wake()
  }
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, letGo, { signal })
  handle.addEventListener(
    'pointerenter',
    (event) => {
      if (event.pointerType !== 'mouse' || event.buttons !== 0) return
      lanyard.nudge(Math.max(-PASSING, Math.min(PASSING, event.movementX * 12)))
      wake()
    },
    { signal },
  )
  // The end of a drag is a click too: it stops here, before the button hears it. A key's click has no detail.
  handle.addEventListener(
    'click',
    (event) => {
      if (wasDragged && event.detail > 0) event.stopImmediatePropagation()
      wasDragged = false
    },
    { signal, capture: true },
  )

  const sizes = new ResizeObserver(measure)
  sizes.observe(stage)
  const sight = new IntersectionObserver((entries) => {
    isOnScreen = entries[entries.length - 1]?.isIntersecting ?? false
    if (!isOnScreen) return
    if (!hasArrived) {
      hasArrived = true
      lanyard.nudge(ARRIVAL)
    }
    wake()
  })
  sight.observe(stage)

  return {
    show(next) {
      side = next
      lanyard.show(next, { still: reducedMotion.matches })
      if (reducedMotion.matches) draw()
      wake()
    },
    destroy() {
      listeners.abort()
      sizes.disconnect()
      sight.disconnect()
      cancelAnimationFrame(frame)
    },
  }
}

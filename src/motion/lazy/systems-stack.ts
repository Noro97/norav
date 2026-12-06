import { motion } from '@norav/design-tokens'
import { STACK, landingY, partOffset, startY } from '@/components/sections/hero/stack-geometry'
import type { MotionHandle, MotionMode } from '../types'

const FINE_POINTER = '(hover: hover) and (pointer: fine)'
const { instant, quick, base } = motion.duration
const EASE = motion.easing.arrive

/** How bright a plane's outline gets as the request lands, and as the response passes back. */
const LANDED = 1
const RETURNING = 0.5
/** How bright the outlines get under the pointer in the gentle form. */
const LIFTED = 0.6

/** The reveal's distance, falling rather than rising: the request comes in from above, and leaves the same way. */
const DROP = motion.reveal.rise

const STILL: MotionHandle = { play() {}, pause() {}, stop() {} }

interface Stop {
  at: number
  y: number
  opacity: number
}

/**
 * The request in time. It drops in one step above the top plane, lands on
 * each plane on the way down with a beat at each, rests at the bottom,
 * passes back up without stopping, and leaves upward. Every interval is a
 * motion token.
 */
function requestPath() {
  const stops: Stop[] = [{ at: 0, y: startY - DROP, opacity: 0 }]
  const visits: number[][] = Array.from({ length: STACK.planes }, () => [])
  let at = quick
  const reach = (y: number, opacity = 1) => stops.push({ at, y, opacity })

  reach(startY)
  for (let plane = 0; plane < STACK.planes; plane++) {
    at += base
    reach(landingY(plane))
    visits[plane]?.push(at)
    at += plane === STACK.planes - 1 ? base : instant
    reach(landingY(plane))
  }
  for (let plane = STACK.planes - 2; plane >= 0; plane--) {
    at += quick
    reach(landingY(plane))
    visits[plane]?.push(at)
  }
  at += quick
  reach(startY)
  at += quick
  reach(startY - DROP, 0)
  return { stops, visits, total: at }
}

/** A plane's outline lights as the request lands on it, and half as much as the response passes back. */
function glowFrames(visits: number[], total: number): Keyframe[] {
  const frames: Keyframe[] = [{ offset: 0, opacity: 0 }]
  visits.forEach((at, pass) => {
    const fade = pass === 0 ? base : quick
    frames.push(
      { offset: (at - instant) / total, opacity: 0, easing: EASE },
      { offset: at / total, opacity: pass === 0 ? LANDED : RETURNING, easing: EASE },
      { offset: Math.min(at + fade, total) / total, opacity: 0 },
    )
  })
  frames.push({ offset: 1, opacity: 0 })
  return frames
}

/** Starts paused at its beginning; then runs forward when on and back when off, from wherever it has got to. */
function reversible(animation: Animation): (on: boolean) => void {
  animation.pause()
  let shown = false
  return (on) => {
    if (on === shown) return
    shown = on
    animation.updatePlaybackRate(on ? 1 : -1)
    animation.play()
  }
}

const planeOf = (element: Element) => Number(element.getAttribute('data-plane'))

type Animate = (element: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) => Animation

/** What hover changes, one toggle per plane: in full the layers part, in the gentle form only the outlines lift. */
function hoverToggles(planes: Element[], mode: MotionMode, animate: Animate): ((on: boolean) => void)[] {
  if (mode === 'full') {
    return planes.map((plane) =>
      reversible(
        animate(plane, [{ transform: 'translateY(0px)' }, { transform: `translateY(${partOffset(planeOf(plane))}px)` }], {
          duration: base,
          easing: EASE,
          fill: 'both',
        }),
      ),
    )
  }
  return planes.flatMap((plane) => {
    const glow = plane.querySelector('[data-glow]')
    return glow ? [reversible(animate(glow, [{ opacity: 0 }, { opacity: LIFTED }], { duration: quick, fill: 'both' }))] : []
  })
}

/**
 * The hero's systems stack, moving. In full, a request travels down through
 * the planes and back once, and under a fine pointer the layers part on hover.
 * In the gentle form nothing moves: the stylesheet has already parted the
 * stack, and hover only lifts the outlines. Everything is Web Animations, so
 * React's markup is never touched and `stop` hands back the static drawing.
 */
export function start(root: HTMLElement, { mode }: { mode: MotionMode }): MotionHandle {
  if (typeof root.animate !== 'function') return STILL

  const planes = [...root.querySelectorAll('[data-plane]')]
  const packet = root.querySelector('[data-packet]')
  const animations: Animation[] = []
  const animate: Animate = (element, keyframes, options) => {
    const animation = element.animate(keyframes, options)
    animations.push(animation)
    return animation
  }

  const travel: Animation[] = []
  if (mode === 'full' && packet) {
    const { stops, visits, total } = requestPath()
    const frames = stops.map((stop) => ({
      offset: stop.at / total,
      transform: `translateY(${stop.y - startY}px)`,
      opacity: stop.opacity,
      easing: EASE,
    }))
    travel.push(animate(packet, frames, { duration: total }))
    for (const plane of planes) {
      const glow = plane.querySelector('[data-glow]')
      if (glow) travel.push(animate(glow, glowFrames(visits[planeOf(plane)] ?? [], total), { duration: total }))
    }
    travel.forEach((animation) => animation.pause())
  }

  const listening = new AbortController()
  if (window.matchMedia(FINE_POINTER).matches) {
    const toggles = hoverToggles(planes, mode, animate)
    // The request isn't inside a plane, so parting the stack under it would
    // land it beside its ports. The layers wait until it has gone.
    const request = travel[0]
    let hovered = false
    const apply = () => {
      const travelling = request !== undefined && request.playState !== 'finished'
      toggles.forEach((toggle) => toggle(hovered && !travelling))
    }
    const hover = (on: boolean) => () => {
      hovered = on
      apply()
    }
    root.addEventListener('pointerenter', hover(true), { signal: listening.signal })
    root.addEventListener('pointerleave', hover(false), { signal: listening.signal })
    request?.addEventListener('finish', apply, { signal: listening.signal })
  }

  return {
    play: () => travel.forEach((animation) => animation.playState === 'paused' && animation.play()),
    pause: () => travel.forEach((animation) => animation.playState === 'running' && animation.pause()),
    stop: () => {
      listening.abort()
      animations.forEach((animation) => animation.cancel())
    },
  }
}

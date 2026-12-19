import { motion } from '@norav/design-tokens'
import { ART, TILT } from '@/components/sections/lab-specimen/geometry'
import type { MotionHandle, MotionMode } from '@/motion/types'
import { createFrameMeter, type FrameMeter } from './frames'
import { CONTOUR, SPECIMEN } from './lab-shaders'
import { createStage, type Stage } from './stage'

const STILL: MotionHandle = { play() {}, pause() {}, stop() {} }
/**
 * The canvas while it measures: as good as unseen over a poster of the same
 * drawing, but not 0, where Chrome skips the GPU's work and every frame would
 * seem to hold.
 */
const MEASURING_OPACITY = 0.01
const FINE_POINTER = '(hover: hover) and (pointer: fine)'
const EASE = motion.easing.arrive

/** The light closes most of the gap to the pointer in about a quarter of a second, then rests. */
const FOLLOW_MS = 90
const AT_REST = 0.002
/** How far in front of the glass the pointer's light hangs, in the drawing's units. */
const LAMP_DEPTH = 70
/** The light follows a pointer this far outside the box, so it doesn't snap off at the edge. */
const REACH_PX = 48

const PALETTE = {
  u_ground: '--color-tertiary-bg',
  u_ink: '--color-tertiary-ink',
  u_copper: '--color-secondary-500',
  u_rust: '--color-secondary-400',
} as const

type Shown = 'specimen' | 'contour' | 'poster'

/** The palette's colours as the shader wants them, from the tokens the page already resolved. */
function setPalette(stage: Stage, root: HTMLElement) {
  const probe = document.createElement('i')
  probe.hidden = true
  root.append(probe)
  Object.entries(PALETTE).forEach(([uniform, token]) => {
    probe.style.color = `var(${token})`
    const parts = getComputedStyle(probe).color.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? []
    const [r = 0, g = 0, b = 0] = parts.length === 3 ? parts : []
    stage.set(uniform, r / 255, g / 255, b / 255)
  })
  probe.remove()
}

/** Where the poster drew the specimen in the box, which is where the shader must draw it. */
function placement(root: HTMLElement, poster: Element) {
  const box = root.getBoundingClientRect()
  const drawn = poster.getBoundingClientRect()
  const scale = Math.min(drawn.width / ART.width, drawn.height / ART.height) || 1
  return {
    box,
    scale,
    left: drawn.left - box.left + (drawn.width - ART.width * scale) / 2,
    top: drawn.top - box.top + (drawn.height - ART.height * scale) / 2,
  }
}

/**
 * The Lab teaser's WebGL piece, started by `Enhance` once the page has loaded
 * and the box is near: the specimen raymarched over its poster. In its first
 * second on screen it measures its frames, unseen, and fades in once it holds
 * them; where it can't the contour field is measured next, and where that
 * can't either, the poster stays.
 * A lost context puts the poster back. It draws only while something
 * changes: the measuring, or the light following a mouse.
 */
export function start(root: HTMLElement, { mode }: { mode: MotionMode }): MotionHandle {
  const poster = root.querySelector('[data-specimen-poster]')
  if (mode === 'gentle' || !poster) return STILL

  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.opacity = String(MEASURING_OPACITY)
  let shown: Shown = 'specimen'
  let ready = false
  let stopped = false
  let playing = false
  let revealed = false
  let measuring = false
  let meter: FrameMeter = createFrameMeter()
  let frame = 0
  let last = 0
  let place = placement(root, poster)
  const lamp = { x: 0, y: ART.ground - ART.height / 2, on: 0 }
  const target = { ...lamp }

  const stage = createStage(canvas, () => giveUp())
  if (!stage) return STILL
  root.append(canvas)
  setPalette(stage, root)

  const request = () => {
    if (!frame && ready && playing && !stopped && shown !== 'poster') frame = requestAnimationFrame(draw)
  }

  const layout = () => {
    place = placement(root, poster)
    stage.resize(place.box.width, place.box.height, window.devicePixelRatio || 1)
    const pixels = canvas.width / (place.box.width || 1)
    stage.set('u_art', place.left * pixels, place.top * pixels, place.scale * pixels, 0)
    request()
  }

  /** The light in the world, on a plane just in front of the glass, under the pointer's place on the drawing. */
  const setLamp = () => {
    const depth = (LAMP_DEPTH + lamp.y * TILT.sin) / TILT.cos
    stage.set('u_lamp', lamp.x, lamp.y * TILT.cos + depth * TILT.sin, -lamp.y * TILT.sin + depth * TILT.cos, lamp.on)
  }

  const onPointer = (event: PointerEvent) => {
    if (!playing) return
    // Read now: the page may have scrolled since the last layout.
    const box = root.getBoundingClientRect()
    const { scale, left, top } = place
    target.x = (event.clientX - box.left - left) / scale - ART.width / 2
    target.y = ART.ground - (event.clientY - box.top - top) / scale
    const near =
      event.clientX > box.left - REACH_PX &&
      event.clientX < box.right + REACH_PX &&
      event.clientY > box.top - REACH_PX &&
      event.clientY < box.bottom + REACH_PX
    target.on = near ? 1 : 0
    if (near || lamp.on > 0) request()
  }

  /** A pointer that leaves the window sends no more moves, so the light goes out here. */
  const onLeave = (event: PointerEvent) => {
    if (event.relatedTarget || target.on === 0) return
    target.on = 0
    request()
  }

  /** Eases the light towards the pointer; false once it has arrived. */
  const follow = (elapsed: number) => {
    const step = 1 - Math.exp(-elapsed / FOLLOW_MS)
    lamp.x += (target.x - lamp.x) * step
    lamp.y += (target.y - lamp.y) * step
    lamp.on += (target.on - lamp.on) * step
    const travel = Math.hypot(target.x - lamp.x, target.y - lamp.y) * lamp.on
    const resting = Math.abs(target.on - lamp.on) < AT_REST && travel < 0.5
    if (resting) lamp.on = target.on
    return !resting
  }

  function draw(now: number) {
    frame = 0
    if (!playing || stopped) return
    const moving = follow(last ? now - last : 16)
    last = now
    setLamp()
    const isResting = meter.isResting
    if (!isResting) stage!.draw()
    if (measuring) {
      const verdict = meter.tick(now)
      if (verdict !== 'measuring') measuring = false
      // Measured unseen, so a reader never watches one drawing swap for another.
      if (verdict === 'holds' && !revealed) {
        // A box resized while the meter rested is empty, and nothing more may come to draw it.
        if (isResting) stage!.draw()
        reveal()
      }
      if (verdict === 'drops') void fallBack()
    }
    if (measuring || moving) request()
    // Resting: the next frame, whenever it comes, eases from here rather than leaping the gap.
    else last = 0
  }

  function reveal() {
    revealed = true
    canvas.style.opacity = '1'
    canvas.animate?.([{ opacity: MEASURING_OPACITY }, { opacity: 1 }], { duration: motion.duration.base, easing: EASE })
  }

  function begin(next: Shown) {
    if (stopped || shown === 'poster') return
    shown = next
    ready = true
    root.dataset.gl = next
    meter = createFrameMeter()
    measuring = true
    request()
  }

  async function fallBack() {
    if (shown === 'specimen' && (await stage!.use(CONTOUR))) begin('contour')
    else giveUp()
  }

  /**
   * Back to the poster, at once: a fallback comes only while measuring, before
   * the reveal, and a lost context has nothing left to fade.
   */
  function giveUp() {
    if (stopped || shown === 'poster') return
    shown = 'poster'
    root.dataset.gl = 'poster'
    measuring = false
    release()
    canvas.remove()
  }

  const resizing = new ResizeObserver(layout)

  function release() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    resizing.disconnect()
    document.removeEventListener('pointermove', onPointer)
    document.removeEventListener('pointerout', onLeave)
    stage!.dispose()
  }

  resizing.observe(root)
  if (window.matchMedia(FINE_POINTER).matches) {
    document.addEventListener('pointermove', onPointer, { passive: true })
    document.addEventListener('pointerout', onLeave, { passive: true })
  }
  layout()
  void stage.use(SPECIMEN).then((built) => {
    if (stopped) return
    if (built) begin('specimen')
    else void fallBack()
  })

  return {
    play() {
      playing = true
      request()
    },
    pause() {
      playing = false
      last = 0
      target.on = 0
      lamp.on = 0
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      meter.interrupt()
    },
    stop() {
      if (stopped) return
      stopped = true
      release()
      canvas.remove()
      delete root.dataset.gl
    },
  }
}

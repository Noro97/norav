import { motion } from '@norav/design-tokens'
import type { MotionHandle, MotionMode } from '@/motion/types'
import { acquireGL, isSoftware } from '../acquire'
import { createFrameMeter, type Verdict } from '../frames'
import { createTraffic } from './contacts'
import { createRadarRenderer, type Heat, type RadarRenderer, type Rgb } from './renderer'
import { SCALE } from './scope'

const STILL: MotionHandle = { play() {}, pause() {}, stop() {} }
const BUFFER: WebGLContextAttributes = { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true }
/** As good as unseen over the still scope while the first frames are measured; at 0 Chrome skips the GPU's work. */
const MEASURING_OPACITY = 0.01
const MAX_RATIO = 2
const MAX_SIDE = 1280
const LONGEST_FRAME = 0.05
/** The light under the pointer: how fast it follows, and the spring it comes up and dies away on. */
const FOLLOW = 10
const SPRING = 120
const DAMPING = 19

/** A token's colour as light, which is what the shader adds up. */
function lightOf(root: HTMLElement, token: string): Rgb {
  const probe = document.createElement('i')
  probe.style.color = `var(${token})`
  root.append(probe)
  const [r = 255, g = 255, b = 255] = getComputedStyle(probe).color.match(/[\d.]+/g)?.map(Number) ?? []
  probe.remove()
  const linear = (value: number) => (value / 255) ** 2.2
  return [linear(r), linear(g), linear(b)]
}

/**
 * React Bits' Radar (owner, 2026-12-19) over its still scope, started by `Enhance`. It measures its
 * first frames unseen, waits for the scope to finish drawing itself in, and takes the sweep on from
 * where the scope has it. If the frames don't hold it tries once more at one pixel to one; if those
 * don't either, or the processor would draw it, or the context is lost, the still scope stays.
 */
export function start(root: HTMLElement, { mode }: { mode: MotionMode }): MotionHandle {
  if (mode === 'gentle') return STILL
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.opacity = String(MEASURING_OPACITY)
  const lease = acquireGL(canvas, BUFFER)
  if (!lease) return STILL
  const { gl } = lease
  const handBack = () => {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    lease.release()
  }
  if (isSoftware(gl)) {
    handBack()
    return STILL
  }

  let isStopped = false
  let isPlaying = false
  let isReady = false
  let isLive = false
  let frame = 0
  let last = 0
  let maxRatio = MAX_RATIO
  let meter = createFrameMeter()
  let verdict: Verdict = 'measuring'
  const traffic = createTraffic()
  const heat: Heat & { velocity: number } = { x: 0, y: 0, level: 0, velocity: 0 }
  const pointer = { x: 0, y: 0, isNear: false }

  const stop = () => {
    if (isStopped) return
    isStopped = true
    cancelAnimationFrame(frame)
    resizing.disconnect()
    window.removeEventListener('pointermove', onPointer)
    document.documentElement.removeEventListener('pointerleave', onLeave)
    canvas.removeEventListener('webglcontextlost', stop)
    canvas.remove()
    delete root.dataset.gl
    handBack()
  }
  let renderer: RadarRenderer
  try {
    renderer = createRadarRenderer(gl, {
      accent: lightOf(root, '--color-secondary-500'),
      ink: lightOf(root, '--color-tertiary-ink'),
    })
  } catch {
    // A context lost as it was given hands out no objects. The scope stays still.
    handBack()
    return STILL
  }

  const request = () => {
    if (!frame && isReady && isPlaying && !isStopped) frame = requestAnimationFrame(draw)
  }
  const resize = () => {
    const side = root.clientWidth
    renderer.resize(side, Math.min(window.devicePixelRatio || 1, maxRatio, MAX_SIDE / Math.max(side, 1)))
  }
  const resizing = new ResizeObserver(() => {
    resize()
    // A new size empties the canvas, so it is drawn before this frame is shown.
    if (isLive) renderer.draw(traffic, heat)
    request()
  })

  function onPointer(event: PointerEvent) {
    // A finger is scrolling, not pointing.
    if (!isPlaying || event.pointerType === 'touch') return
    const box = root.getBoundingClientRect()
    const radius = (box.width * SCALE) / 2
    pointer.x = (event.clientX - box.left - box.width / 2) / radius
    pointer.y = (box.top + box.height / 2 - event.clientY) / radius
    pointer.isNear = Math.hypot(pointer.x, pointer.y) < 0.98
  }
  function onLeave() {
    pointer.isNear = false
  }

  const warm = (dt: number) => {
    traffic.cursor.isInside = pointer.isNear
    if (pointer.isNear) {
      traffic.cursor.x = pointer.x
      traffic.cursor.y = pointer.y
      const step = 1 - Math.exp(-dt * FOLLOW)
      heat.x += (pointer.x - heat.x) * step
      heat.y += (pointer.y - heat.y) * step
    }
    heat.velocity += (SPRING * (Number(pointer.isNear) - heat.level) - DAMPING * heat.velocity) * dt
    heat.level = Math.min(1.2, Math.max(0, heat.level + heat.velocity * dt))
  }

  function draw(now: number) {
    frame = 0
    if (isStopped || !isPlaying) return
    const dt = last ? Math.min(LONGEST_FRAME, (now - last) / 1000) : 1 / 60
    last = now
    if (isLive) {
      warm(dt)
      traffic.advance(dt)
    }
    if (!meter.isResting) renderer.draw(traffic, heat)
    if (verdict === 'measuring') {
      verdict = meter.tick(now)
      if (verdict === 'holds') void reveal()
      if (verdict === 'drops') settleForLess()
    }
    // Between the measuring and the reveal there is nothing new to draw.
    if (isLive || verdict === 'measuring') request()
  }

  function settleForLess() {
    if (maxRatio === 1 || canvas.width <= root.clientWidth) {
      stop()
      return
    }
    maxRatio = 1
    meter = createFrameMeter()
    verdict = 'measuring'
    resize()
  }

  async function reveal() {
    await Promise.allSettled((root.getAnimations?.({ subtree: true }) ?? []).map((each) => each.finished))
    if (isStopped) return
    isLive = true
    last = 0
    canvas.style.opacity = '1'
    const fade = canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: motion.duration.slow, easing: motion.easing.arrive })
    request()
    // The still scope goes once the canvas covers it, so the radar never dims on the way.
    await fade?.finished.catch(() => undefined)
    if (!isStopped) root.dataset.gl = 'live'
  }

  canvas.addEventListener('webglcontextlost', stop)
  window.addEventListener('pointermove', onPointer, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  root.append(canvas)
  resizing.observe(root)
  resize()
  void renderer.ready().then((isBuilt) => {
    if (isStopped) return
    if (!isBuilt) {
      stop()
      return
    }
    isReady = true
    request()
  })

  return {
    play() {
      isPlaying = true
      request()
    },
    pause() {
      isPlaying = false
      last = 0
      cancelAnimationFrame(frame)
      frame = 0
      meter.interrupt()
    },
    stop,
  }
}

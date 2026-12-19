import { motion } from '@norav/design-tokens'
import { THEME_EVENT } from '@/content/theme'
import type { MotionHandle, MotionMode } from '@/motion/types'
import { createFrameMeter } from '../frames'
import { createStage } from '../stage'
import { SQUIRCLES } from './shader'

const STILL: MotionHandle = { play() {}, pause() {}, stop() {} }
/** As good as unseen while the first frames are measured; at 0 Chrome skips the GPU's work. */
const MEASURING_OPACITY = 0.01
/** No leap after a frame that came late. */
const LONGEST_FRAME_MS = 50
/** Where the still frame stands: a moment with cells open across the box. */
const STILL_TIME = 14
/** How much of the way to the pointer each frame covers. */
const FOLLOW = 0.08
/** The theme's colours the shader draws in, so a theme changed in the CMS changes it too. */
const COLOURS = {
  u_ground: '--color-tertiary-bg',
  u_lead: '--color-primary-500',
  u_trail: '--color-primary-700',
  u_hot: '--color-tertiary-ink',
}

function setColours(root: HTMLElement, set: (name: string, ...values: number[]) => void) {
  Object.entries(COLOURS).forEach(([uniform, variable]) => {
    // An element each: under reduced motion a changed colour is a transition, read before it arrives.
    const probe = document.createElement('i')
    probe.style.color = `var(${variable})`
    root.append(probe)
    const [r = 0, g = 0, b = 0] = getComputedStyle(probe).color.match(/[\d.]+/g)?.map(Number) ?? []
    probe.remove()
    set(uniform, r / 255, g / 255, b / 255)
  })
}

/**
 * The grid of glowing squircles (owner, 2026-12-19) behind the hero, started by `Enhance`. It measures
 * its first frames unseen, then fades in and moves, and the cells near a mouse light up. Under reduced
 * motion, or where the frames don't hold, it stands still: one frame, drawn again only when the box
 * changes. Where the processor would draw it, or without a context, the hero keeps the page's ground.
 */
export function start(root: HTMLElement, { mode }: { mode: MotionMode }): MotionHandle {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.opacity = String(MEASURING_OPACITY)
  let isStopped = false
  let isPlaying = false
  let isBuilt = false
  let isShown = false
  let isMoving = mode === 'full'
  let frame = 0
  let last = 0
  let time = STILL_TIME
  let pointer = { x: 0.5, y: 0.5, felt: 0 }
  let target = pointer
  const meter = createFrameMeter()

  const stage = createStage(canvas, () => stop(), { hardwareOnly: true })
  if (!stage) return STILL
  root.append(canvas)
  setColours(root, stage.set)

  const paint = () => {
    stage.set('u_time', time)
    stage.set('u_pointer', pointer.x, pointer.y, pointer.felt)
    stage.draw()
  }
  const request = () => {
    if (!frame && isBuilt && isMoving && isPlaying && !isStopped) frame = requestAnimationFrame(draw)
  }

  function show() {
    isShown = true
    canvas.style.opacity = '1'
    if (mode === 'full') {
      canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: motion.duration.slow, easing: motion.easing.arrive })
    }
    root.dataset.gl = isMoving ? 'live' : 'still'
    if (!isMoving) return
    section?.addEventListener('pointermove', onMove, { passive: true })
    section?.addEventListener('pointerleave', onLeave)
  }

  function draw(now: number) {
    frame = 0
    if (isStopped || !isPlaying) return
    if (last) time += Math.min(now - last, LONGEST_FRAME_MS) / 1000
    last = now
    pointer = {
      x: pointer.x + (target.x - pointer.x) * FOLLOW,
      y: pointer.y + (target.y - pointer.y) * FOLLOW,
      felt: pointer.felt + (target.felt - pointer.felt) * FOLLOW,
    }
    paint()
    if (!isShown) {
      const verdict = meter.tick(now)
      if (verdict === 'drops') isMoving = false
      if (verdict !== 'measuring') show()
    }
    request()
  }

  const resizing = new ResizeObserver(() => {
    stage.resize(root.clientWidth, root.clientHeight, window.devicePixelRatio || 1)
    // A new size empties the canvas, so it is drawn before this frame is shown.
    if (isShown) paint()
  })
  resizing.observe(root)

  // The box lies under the words and takes no events itself, so it hears the section's.
  const section = root.parentElement
  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || !isPlaying) return
    const box = root.getBoundingClientRect()
    const next = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height, felt: 1 }
    // It lights up where the mouse came in, rather than sweep over from where it left.
    if (pointer.felt < MEASURING_OPACITY) pointer = { ...next, felt: pointer.felt }
    target = next
  }
  const onLeave = () => {
    target = { ...target, felt: 0 }
  }

  /** The published theme can land after the bundled one, and the buffer is opaque. */
  const onTheme = () => {
    setColours(root, stage.set)
    if (isShown) paint()
  }
  window.addEventListener(THEME_EVENT, onTheme)

  function stop() {
    if (isStopped) return
    isStopped = true
    cancelAnimationFrame(frame)
    resizing.disconnect()
    section?.removeEventListener('pointermove', onMove)
    section?.removeEventListener('pointerleave', onLeave)
    window.removeEventListener(THEME_EVENT, onTheme)
    stage!.dispose()
    canvas.remove()
    delete root.dataset.gl
  }

  void stage.use(SQUIRCLES).then((built) => {
    if (isStopped) return
    if (!built) {
      stop()
      return
    }
    isBuilt = true
    if (isMoving) {
      request()
      return
    }
    paint()
    show()
  })

  return {
    play() {
      isPlaying = true
      request()
    },
    pause() {
      isPlaying = false
      last = 0
      // The mouse is elsewhere by the time the hero is back on screen.
      pointer = target = { ...target, felt: 0 }
      cancelAnimationFrame(frame)
      frame = 0
      meter.interrupt()
    },
    stop,
  }
}

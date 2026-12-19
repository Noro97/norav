import { motion } from '@norav/design-tokens'
import type { MotionHandle, MotionMode } from '@/motion/types'
import { createFrameMeter } from '../frames'
import { createStage } from '../stage'
import { GOD_RAYS } from './shader'

const STILL: MotionHandle = { play() {}, pause() {}, stop() {} }
/** As good as unseen while the first frames are measured; at 0 Chrome skips the GPU's work. */
const MEASURING_OPACITY = 0.01
/** The original's default speed, and no leap after a frame that came late. */
const SPEED = 0.75
const LONGEST_FRAME_MS = 50

function setGround(root: HTMLElement, set: (name: string, ...values: number[]) => void) {
  const probe = document.createElement('i')
  probe.style.color = 'var(--color-tertiary-bg)'
  root.append(probe)
  const [r = 0, g = 0, b = 0] = getComputedStyle(probe).color.match(/[\d.]+/g)?.map(Number) ?? []
  probe.remove()
  set('u_ground', r / 255, g / 255, b / 255)
}

/**
 * Paper's God Rays (owner, 2026-12-19) behind the hero, started by `Enhance`. They measure their
 * first frames unseen, then fade in and move. Under reduced motion, or where the frames don't hold,
 * the rays stand still: one frame, drawn again only when the box changes. Where the processor would
 * draw them, or without a context, the hero keeps the page's ground.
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
  let time = 0
  const meter = createFrameMeter()

  const stage = createStage(canvas, () => stop(), { hardwareOnly: true })
  if (!stage) return STILL
  root.append(canvas)
  setGround(root, stage.set)

  const paint = () => {
    stage.set('u_time', time)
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
  }

  function draw(now: number) {
    frame = 0
    if (isStopped || !isPlaying) return
    if (last) time += (Math.min(now - last, LONGEST_FRAME_MS) / 1000) * SPEED
    last = now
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

  function stop() {
    if (isStopped) return
    isStopped = true
    cancelAnimationFrame(frame)
    resizing.disconnect()
    stage!.dispose()
    canvas.remove()
    delete root.dataset.gl
  }

  void stage.use(GOD_RAYS).then((built) => {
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
      cancelAnimationFrame(frame)
      frame = 0
      meter.interrupt()
    },
    stop,
  }
}

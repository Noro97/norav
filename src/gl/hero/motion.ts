import { motion } from '@norav/design-tokens'
import { THEME_EVENT } from '@/content/theme'
import type { MotionHandle, MotionMode } from '@/motion/types'
import { createFrameMeter } from '../frames'
import { createGaze, REST, robotPose, STILL_TIME, type Aim, type Gaze } from './gaze'
import { createHeroLayers, type Box, type Values } from './layers'

const STILL: MotionHandle = { play() {}, pause() {}, stop() {} }
/** As good as unseen while the first frames are measured; at 0 Chrome skips the GPU's work. */
const MEASURING_OPACITY = 0.01
/** No leap after a frame that came late. */
const LONGEST_FRAME_MS = 50
/** How fast the grid's light follows the pointer, per second. */
const FOLLOW = 5
/** The robot's buffer, at its sharpest and for a machine that can't hold that. */
const ROBOT_PIXELS = [900_000, 260_000]
/** Where the middle of the face is in the robot's box, from its top left corner. */
const FACE = { x: 0.5, y: 0.39 }
/** Slower than this, in radians a second, the robot is drawn every other frame: nobody can tell. */
const STEADY = 0.02
/** The theme's colours the shaders draw in, so a theme changed in the CMS changes them too. */
const COLOURS = {
  u_ground: '--color-tertiary-bg',
  u_lead: '--color-primary-500',
  u_trail: '--color-primary-700',
  u_hot: '--color-tertiary-ink',
  u_live: '--color-secondary-500',
}

function readColours(root: HTMLElement): Values {
  return Object.fromEntries(
    Object.entries(COLOURS).map(([uniform, variable]) => {
      // An element each: under reduced motion a changed colour is a transition, read before it arrives.
      const probe = document.createElement('i')
      probe.style.color = `var(${variable})`
      root.append(probe)
      const [r = 0, g = 0, b = 0] = getComputedStyle(probe).color.match(/[\d.]+/g)?.map(Number) ?? []
      probe.remove()
      return [uniform, [r / 255, g / 255, b / 255]]
    }),
  )
}

const linear = (colours: Values): Values =>
  Object.fromEntries(Object.entries(colours).map(([name, channels]) => [name, channels.map((channel) => channel ** 2.2)]))

/**
 * The hero's drawing, started by `Enhance`: a grid of glowing squircles and, where the hero shows the
 * robot, the robot in front of it (owner, 2026-12-19). It measures its first frames unseen, then fades
 * in over the robot's still picture and moves: the cells near a mouse light up, and the robot looks at
 * it. Under reduced motion, or where the frames don't hold, it stands still: one frame, drawn again
 * only when the box changes. Where the processor would draw it, or without a context, the hero keeps
 * the page's ground and the still picture.
 */
export function start(root: HTMLElement, { mode }: { mode: MotionMode }): MotionHandle {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.opacity = String(MEASURING_OPACITY)
  const still = root.parentElement?.querySelector<HTMLElement>('[data-robot]') ?? null
  let isStopped = false
  let isPlaying = false
  let isBuilt = false
  let hasRobot = false
  let isShown = false
  let isMoving = mode === 'full'
  let frame = 0
  let frames = 0
  let last = 0
  let time = STILL_TIME
  let light = { x: 0.5, y: 0.5, felt: 0 }
  let lightAt = light
  let aim: Aim | null = null
  let isPleased = false
  let level = 0
  let dim: number[] = []
  let meter = createFrameMeter()
  const gazing = createGaze()

  const layers = createHeroLayers(canvas, () => stop())
  if (!layers) return STILL
  root.append(canvas)
  // In a chunk of its own: a hero with a photo has no robot. If it never arrives, the still picture stays.
  const loading = still ? import('./robot').then(({ ROBOT }) => ROBOT, () => null) : Promise.resolve(null)
  let colours = readColours(root)
  let robotColours = linear(colours)

  const robotBox = (): Box | null => {
    if (!still) return null
    const box = still.getBoundingClientRect()
    const from = root.getBoundingClientRect()
    return { left: box.left - from.left, top: box.top - from.top, width: box.width, height: box.height }
  }

  const paint = (gaze: Gaze, isTurning: boolean) => {
    const clock = { u_time: [time] }
    layers.drawGrid({ ...colours, ...clock, u_pointer: [light.x, light.y, light.felt] })
    if (isTurning || frames % 2 === 0) {
      const breath = 0.005 * Math.sin((time - STILL_TIME) * 1.5)
      layers.drawRobot({
        ...robotColours,
        ...clock,
        ...robotPose(gaze, breath),
      })
    }
    layers.compose({ u_ground: colours.u_ground!, u_dim: dim })
  }
  const repaint = () => {
    frames = 0
    paint(isMoving ? gazing.gaze : REST, true)
  }
  const request = () => {
    if (!frame && isBuilt && isMoving && isPlaying && !isStopped) frame = requestAnimationFrame(draw)
  }
  const resize = () => {
    // The stylesheet says where the words are, and that changes only with the width.
    const style = getComputedStyle(root)
    dim = ['--dim', '--dim-from', '--dim-to'].map((name) => Number(style.getPropertyValue(name)))
    layers.resize(root.clientWidth, root.clientHeight, window.devicePixelRatio || 1, robotBox(), ROBOT_PIXELS[level]!)
  }

  function show() {
    isShown = true
    canvas.style.opacity = '1'
    const fade = mode === 'full' && canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: motion.duration.slow, easing: motion.easing.arrive })
    const settle = () => {
      if (isStopped) return
      root.dataset.gl = isMoving ? 'live' : 'still'
      if (hasRobot) still?.setAttribute('data-drawn', '')
    }
    if (fade) void fade.finished.then(settle, () => undefined)
    else settle()
    if (!isMoving) return
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
  }

  function measure(now: number) {
    const verdict = meter.tick(now)
    if (verdict === 'measuring') return
    if (verdict === 'drops' && level < ROBOT_PIXELS.length - 1) {
      level += 1
      meter = createFrameMeter()
      resize()
      return
    }
    if (verdict === 'drops') {
      // One frame can take its time, so the still one is sharp again.
      isMoving = false
      level = 0
      resize()
      repaint()
    }
    show()
  }

  function draw(now: number) {
    frame = 0
    if (isStopped || !isPlaying) return
    const seconds = last ? Math.min(now - last, LONGEST_FRAME_MS) / 1000 : 0
    last = now
    // Until it is seen it holds the still picture's moment and pose, so nothing jumps as it fades in.
    const isLive = root.dataset.gl === 'live'
    if (isLive) time += seconds
    frames += 1
    const step = 1 - Math.exp(-FOLLOW * seconds)
    light = {
      x: light.x + (lightAt.x - light.x) * step,
      y: light.y + (lightAt.y - light.y) * step,
      felt: light.felt + (lightAt.felt - light.felt) * step,
    }
    const before = gazing.gaze
    const gaze = isLive ? gazing.advance(seconds, aim, isPleased) : before
    const isTurning =
      !isShown || gaze.blink > 0 || Math.abs(gaze.yaw - before.yaw) + Math.abs(gaze.eyeX - before.eyeX) + Math.abs(gaze.pitch - before.pitch) > STEADY * seconds
    if (isShown || !meter.isResting) paint(gaze, isTurning)
    if (!isShown) measure(now)
    request()
  }

  const resizing = new ResizeObserver(() => {
    resize()
    // A new size empties the canvas, so it is drawn before this frame is shown.
    if (isShown) repaint()
  })
  resizing.observe(root)
  if (still) resizing.observe(still)

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || !isPlaying) return
    const box = root.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    const isInside = x >= 0 && x <= 1 && y >= 0 && y <= 1
    const next = { x, y, felt: isInside ? 1 : 0 }
    // It lights up where the mouse came in, rather than sweep over from where it left.
    if (light.felt < MEASURING_OPACITY) light = { ...next, felt: light.felt }
    lightAt = next
    const face = robotBox()
    if (!face) return
    aim = {
      x: (event.clientX - box.left - face.left) / face.width - FACE.x,
      y: ((event.clientY - box.top - face.top) / face.height - FACE.y) * (face.height / face.width),
    }
    isPleased = event.target instanceof Element && Boolean(event.target.closest('.hero a'))
  }
  const onLeave = () => {
    lightAt = { ...lightAt, felt: 0 }
    aim = null
    isPleased = false
  }

  /** The published theme can land after the bundled one, and the buffer is opaque. */
  const onTheme = () => {
    colours = readColours(root)
    robotColours = linear(colours)
    if (isShown) repaint()
  }
  window.addEventListener(THEME_EVENT, onTheme)

  function stop() {
    if (isStopped) return
    isStopped = true
    cancelAnimationFrame(frame)
    resizing.disconnect()
    window.removeEventListener('pointermove', onMove)
    document.documentElement.removeEventListener('pointerleave', onLeave)
    window.removeEventListener(THEME_EVENT, onTheme)
    layers!.dispose()
    canvas.remove()
    delete root.dataset.gl
    still?.removeAttribute('data-drawn')
  }

  const build = async () => {
    const robot = await loading
    const built = isStopped ? null : await layers.ready(robot)
    if (isStopped) return
    if (!built) {
      stop()
      return
    }
    hasRobot = built.hasRobot
    isBuilt = true
    // The observer's first call can come after the shaders are ready.
    resize()
    if (isMoving) {
      request()
      return
    }
    repaint()
    show()
  }
  void build()

  return {
    play() {
      isPlaying = true
      request()
    },
    pause() {
      isPlaying = false
      last = 0
      // The mouse is elsewhere by the time the hero is back on screen.
      light = lightAt = { ...lightAt, felt: 0 }
      onLeave()
      cancelAnimationFrame(frame)
      frame = 0
      meter.interrupt()
    },
    stop,
  }
}

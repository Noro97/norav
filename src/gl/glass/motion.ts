import type { MotionHandle, MotionMode } from '@/motion/types'
import { acquireGL, isSoftware } from '../acquire'
import { createFrameMeter, type Verdict } from '../frames'
import { logoField } from './field'
import { createGlassRenderer, type GlassRenderer, type Rgb } from './renderer'
import { END, frameAt, LOGO_AT_REST, OUTRO } from './timeline'

const STILL: MotionHandle = { play() {}, pause() {}, stop() {} }
const BUFFER: WebGLContextAttributes = { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true }
/** The glass spreads past the logo's box, over whatever is there, and takes no clicks from it. */
const CENTRED = 'position:absolute;left:50%;top:50%;translate:-50% -50%;pointer-events:none'
/** As good as unseen over the still logo while the first frames are measured; at 0 Chrome skips the GPU's work. */
const MEASURING_OPACITY = 0.01
/** A full tile of glass, the dearest frame there is, is the one to measure. */
const MEASURED_AT = 0.75
/** The canvas round the tile, in tiles: room for the glass at its largest and the ripple it sends out. */
const ROOM = 1.6
const MAX_RATIO = 2
const MAX_PIXELS = 1_100_000
const LONGEST_FRAME = 0.05

/** A token's colour as the shader wants it. */
function colorOf(root: HTMLElement, token: string): Rgb {
  const probe = document.createElement('i')
  probe.style.color = `var(${token})`
  root.append(probe)
  const [r = 0, g = 0, b = 0] = getComputedStyle(probe).color.match(/[\d.]+/g)?.map(Number) ?? []
  probe.remove()
  return [r / 255, g / 255, b / 255]
}

/**
 * The Creative Lab logo's glass (owner, 2026-12-20), started by `Enhance` over the still logo: a droplet
 * lands, spreads into a tile that bends the logo, and lets go. It measures a frame of it unseen first, and
 * plays once each time the logo comes on screen, and at a click on the standing logo. Between two it
 * draws nothing. If the frames don't hold it tries once more at one pixel to one; if those don't either, or the
 * processor would draw it, or the context is lost, the still logo stays.
 */
export function start(root: HTMLElement, { mode }: { mode: MotionMode }): MotionHandle {
  const logo = root.querySelector('svg')
  if (mode === 'gentle' || !logo) return STILL
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = CENTRED
  canvas.style.opacity = String(MEASURING_OPACITY)
  const lease = acquireGL(canvas, BUFFER)
  if (!lease) return STILL
  const { gl } = lease
  const handBack = () => {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    lease.release()
  }
  let renderer: GlassRenderer
  try {
    const field = isSoftware(gl) ? null : logoField()
    if (!field) {
      handBack()
      return STILL
    }
    renderer = createGlassRenderer(gl, field, {
      plate: colorOf(root, '--color-tertiary-bg'),
      ink: colorOf(root, '--color-tertiary-ink'),
      accent: colorOf(root, '--color-primary-500'),
    })
  } catch {
    // A context lost as it was given hands out no objects. The logo stays still.
    handBack()
    return STILL
  }

  let isStopped = false
  let isPlaying = false
  let isReady = false
  let frame = 0
  let last = 0
  let tile = 0
  let maxRatio = MAX_RATIO
  let meter = createFrameMeter()
  let verdict: Verdict = 'measuring'
  /** Where the reveal is, in seconds, or null while the logo stands. */
  let time: number | null = null

  const request = () => {
    const hasWork = verdict === 'measuring' || time !== null
    if (!frame && isReady && isPlaying && !isStopped && hasWork) frame = requestAnimationFrame(draw)
  }
  /** Shows the glass or the still logo, which is where the glass leaves off. */
  const show = (isGlass: boolean) => {
    canvas.style.opacity = isGlass ? '1' : '0'
    logo.style.opacity = isGlass ? '0' : ''
  }
  const stand = () => {
    time = null
    if (verdict === 'holds') show(false)
  }
  const reveal = () => {
    if (verdict !== 'holds' || !isPlaying || isStopped || time !== null) return
    root.dataset.gl = 'live'
    root.style.cursor = 'pointer'
    time = -OUTRO
    last = 0
    request()
  }

  const resize = () => {
    const width = logo.getBoundingClientRect().width
    const side = (width / LOGO_AT_REST) * ROOM
    const ratio = Math.min(window.devicePixelRatio || 1, maxRatio, Math.sqrt(MAX_PIXELS) / Math.max(side, 1))
    const pixels = Math.max(1, Math.round(side * ratio))
    canvas.style.width = `${side}px`
    tile = pixels / ROOM
    if (canvas.width === pixels) return
    canvas.width = pixels
    canvas.height = pixels
  }
  const resizing = new ResizeObserver(() => {
    resize()
    // A new size empties the canvas, so it is drawn before this frame is shown.
    if (isReady && time !== null) renderer.draw(frameAt(time), tile)
  })

  function draw(now: number) {
    frame = 0
    if (isStopped || !isPlaying) return
    if (verdict === 'measuring') measure(now)
    else if (time !== null) advance(now, time)
    request()
  }

  function measure(now: number) {
    if (!meter.isResting) renderer.draw(frameAt(MEASURED_AT), tile)
    verdict = meter.tick(now)
    if (verdict === 'holds') reveal()
    if (verdict === 'drops') settleForLess()
  }

  function advance(now: number, from: number) {
    const next = from + (last ? Math.min(LONGEST_FRAME, (now - last) / 1000) : 0)
    last = now
    if (next >= END) {
      stand()
      return
    }
    time = next
    renderer.draw(frameAt(next), tile)
    show(true)
  }

  function settleForLess() {
    if (maxRatio === 1 || (window.devicePixelRatio || 1) <= 1) {
      stop()
      return
    }
    maxRatio = 1
    meter = createFrameMeter()
    verdict = 'measuring'
    resize()
  }

  function stop() {
    if (isStopped) return
    isStopped = true
    cancelAnimationFrame(frame)
    resizing.disconnect()
    root.removeEventListener('click', reveal)
    canvas.removeEventListener('webglcontextlost', stop)
    canvas.remove()
    logo!.style.opacity = ''
    root.style.cursor = ''
    delete root.dataset.gl
    handBack()
  }

  canvas.addEventListener('webglcontextlost', stop)
  root.addEventListener('click', reveal)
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
      reveal()
      request()
    },
    pause() {
      isPlaying = false
      cancelAnimationFrame(frame)
      frame = 0
      stand()
      meter.interrupt()
    },
    stop,
  }
}

import { motion } from '@norav/design-tokens'

/**
 * The digital rain on the back of the About badge while it is shown (owner, 2026-12-18): one colour, no
 * settings. It falls in from the top as the badge turns, and once turned back it slows to a stop as it
 * fades. The frame loop ends with the fade, so at rest nothing is drawn.
 */
const GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホ0123456789'
const COLOR = '#2fe07d'
const TRAIL = 20
const STEP_MS = 45
const EASE_MS = motion.duration.base + motion.duration.slow
/** Glyphs across the card, and the smallest one, so a phone's small card still reads as rain. */
const COLUMNS = 38
const MIN_CELL = 7
const MAX_PIXEL_RATIO = 2

const randomGlyph = () => GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length))

/** The canvas's drawing at its size now, with fresh columns: give it the rain's time in steps. */
function prepare(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): (steps: number) => void {
  const { clientWidth: width, clientHeight: height } = canvas
  const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO)
  const cell = Math.max(MIN_CELL, width / COLUMNS)
  const rows = Math.ceil(height / cell)
  const columns = Array.from({ length: Math.ceil(width / cell) }, () => ({
    glyphs: Array.from({ length: rows }, randomGlyph).join(''),
    delay: Math.random() * rows,
    speed: 0.5 + Math.random() * 0.7,
  }))

  canvas.width = width * ratio
  canvas.height = height * ratio
  context.scale(ratio, ratio)
  context.font = `${cell}px monospace`
  context.textBaseline = 'top'
  context.fillStyle = COLOR

  return (steps) => {
    context.clearRect(0, 0, width, height)
    columns.forEach(({ glyphs, delay, speed }, column) => {
      const fallen = Math.floor(steps * speed - delay)
      if (fallen < 0) return
      const head = fallen % (rows + TRAIL)
      for (let row = Math.max(0, head - TRAIL + 1); row <= Math.min(head, rows - 1); row++) {
        context.globalAlpha = 1 - (head - row) / TRAIL
        context.fillText(glyphs.charAt(row), column * cell, row * cell)
      }
    })
  }
}

/** The rain of one canvas: call it with whether the badge shows it. Under reduced motion it never starts. */
export function createMatrixRain(canvas: HTMLCanvasElement): (shown: boolean) => void {
  const context = canvas.getContext('2d')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let isShown = false
  let frame = 0
  let lastTime = 0
  let clock = 0
  let level = 0
  let draw: ((steps: number) => void) | undefined

  function tick(now: number) {
    const elapsed = Math.max(0, now - lastTime)
    lastTime = now
    level = Math.min(1, Math.max(0, level + (isShown ? elapsed : -elapsed) / EASE_MS))
    clock += elapsed * (isShown ? 1 : level)
    canvas.style.opacity = String(level)
    draw?.(clock / STEP_MS)
    frame = isShown || level > 0 ? requestAnimationFrame(tick) : 0
  }

  return (shown) => {
    isShown = shown && !reducedMotion.matches
    // Shown again before it has faded, the same rain picks up where it was.
    if (!isShown || frame || !context) return
    draw = prepare(canvas, context)
    clock = 0
    lastTime = performance.now()
    frame = requestAnimationFrame(tick)
  }
}

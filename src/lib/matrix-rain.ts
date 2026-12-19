/**
 * The digital rain on the back of the About badge (owner, 2026-12-18): one colour, no settings.
 */
const GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホ0123456789'
const COLOR = '#2fe07d'
const TRAIL = 20
export const STEP_MS = 45
/** Glyphs across the card, and the smallest one. */
const COLUMNS = 38
const MIN_CELL = 7

const randomGlyph = () => GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length))

/** Fresh columns for a drawing this size: give it the rain's time in steps, and it falls in from the top. */
export function createRain(width: number, height: number): (context: CanvasRenderingContext2D, steps: number) => void {
  const cell = Math.max(MIN_CELL, width / COLUMNS)
  const rows = Math.ceil(height / cell)
  const columns = Array.from({ length: Math.ceil(width / cell) }, () => ({
    glyphs: Array.from({ length: rows }, randomGlyph).join(''),
    delay: Math.random() * rows,
    speed: 0.5 + Math.random() * 0.7,
  }))

  return (context, steps) => {
    context.globalAlpha = 1
    context.clearRect(0, 0, width, height)
    context.font = `${cell}px monospace`
    context.textBaseline = 'top'
    context.fillStyle = COLOR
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

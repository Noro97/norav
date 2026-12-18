/** Units of the drawing a second. */
const SPEED = 60
/** How long the text takes to ease to a stop, or back to its pace, in seconds. */
const EASE = 0.25
/** The longest step between two frames, so a tab that was away doesn't jump. */
const LONGEST_STEP = 0.05

/** The offset after `step` more units, kept within one run of the text so the loop has no seam. */
export function nextOffset(offset: number, step: number, run: number): number {
  return (offset - step) % run
}

interface TextLoop {
  /** The text on the path: at least one run more than the path holds. */
  text: SVGTextPathElement
  /** One run of the text, off the path: on it, Safari counts only the letters the path has room for. */
  run: SVGTextContentElement
  /** Whether the reader holds the text still, by pointing at it or focusing it. */
  isHeld: () => boolean
}

/**
 * Moves text along its path until the returned function is called. Characters off the ends of the
 * path aren't drawn, so the text only has to slide back by one run and start again.
 */
export function startTextLoop({ text, run, isHeld }: TextLoop): () => void {
  let width = 0
  let offset = Number(text.getAttribute('startOffset')) || 0
  let pace = isHeld() ? 0 : 1
  let last: number | undefined
  let frame = 0
  let stopped = false

  const measure = () => {
    if (!stopped) width = run.getComputedTextLength()
  }
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw)
    const seconds = Math.min(LONGEST_STEP, (now - (last ?? now)) / 1000)
    last = now
    pace += ((isHeld() ? 0 : 1) - pace) * (1 - Math.exp(-seconds / EASE))
    if (width === 0 || pace < 0.01) return
    offset = nextOffset(offset, SPEED * pace * seconds, width)
    text.setAttribute('startOffset', offset.toFixed(2))
  }

  measure()
  // The display face may arrive after the first measure, and it sets the run at another width.
  void document.fonts?.ready.then(measure)
  frame = requestAnimationFrame(draw)

  return () => {
    stopped = true
    cancelAnimationFrame(frame)
  }
}

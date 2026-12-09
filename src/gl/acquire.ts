/** What a piece holds while it draws: the page's one context, and the way to hand it back. */
export interface Lease {
  readonly gl: WebGL2RenderingContext
  /** Frees the page's context for another piece. A second call does nothing. */
  release(): void
}

/**
 * A full-screen shader draws every pixel itself, so the buffer needs no
 * alpha, depth, stencil or smoothing, and a decoration asks for the
 * low-power GPU where a laptop has two.
 */
const ATTRIBUTES: WebGLContextAttributes = {
  alpha: false,
  antialias: false,
  depth: false,
  stencil: false,
  premultipliedAlpha: false,
  preserveDrawingBuffer: false,
  powerPreference: 'low-power',
}

let held = false

/**
 * The page's one WebGL2 context (D11), for `canvas`. A second piece asking
 * while it is held gets nothing and keeps its poster, as does any piece in a
 * browser that won't give a context.
 */
export function acquireGL(canvas: HTMLCanvasElement): Lease | null {
  if (held) return null
  const gl = canvas.getContext('webgl2', ATTRIBUTES)
  if (!gl) return null
  held = true
  let released = false
  return {
    gl,
    release() {
      if (released) return
      released = true
      held = false
    },
  }
}

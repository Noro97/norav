import { acquireGL, isSoftware } from './acquire'

/** Sharper costs four times the pixels at 3x and shows little in a soft, dark piece. */
export const MAX_PIXEL_RATIO = 1.5
/** A wide screen's box stops growing here, at its own proportions: about 1100 × 550. */
export const MAX_PIXELS = 600_000

/**
 * Three corners from their index alone, (-1,-1), (3,-1) and (-1,3): one
 * triangle that covers the screen, with no buffer to upload.
 */
const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  gl_Position = vec4(corner * 4.0 - 1.0, 0.0, 1.0);
}`

/** The size of the buffer behind a `width` × `height` CSS box, in device pixels. */
export function drawingSize(width: number, height: number, ratio: number): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 }
  const scale = Math.min(ratio, MAX_PIXEL_RATIO)
  const area = width * height * scale * scale
  const fit = area > MAX_PIXELS ? Math.sqrt(MAX_PIXELS / area) : 1
  return { width: Math.floor(width * scale * fit), height: Math.floor(height * scale * fit) }
}

export interface Stage {
  readonly canvas: HTMLCanvasElement
  /** Compiles `fragment` and draws with it from the next frame. False, keeping the shader it had, if it won't build or the context is gone. */
  use(fragment: string): Promise<boolean>
  /** A float or vector uniform, by name. It is set on every frame, so it carries over to the next shader. */
  set(name: string, ...values: number[]): void
  /** Sizes the buffer to a CSS box. The shader reads its size from `u_size`. */
  resize(width: number, height: number, ratio: number): void
  draw(): void
  /** Hands the context back, so the GPU frees it and another piece may have one. */
  dispose(): void
}

type ParallelCompile = { COMPLETION_STATUS_KHR: number }

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

/**
 * A canvas and the page's one context, drawing one fragment shader over the
 * whole buffer. Null if another piece holds the context or the browser
 * gives none. When the browser takes the context away, `onLost` hears it
 * once and nothing is drawn again; the owner puts its poster back.
 * With `hardwareOnly` it is null, too, where the processor would do the drawing.
 */
export function createStage(
  canvas: HTMLCanvasElement,
  onLost: () => void,
  { hardwareOnly = false }: { hardwareOnly?: boolean } = {},
): Stage | null {
  const lease = acquireGL(canvas)
  if (!lease) return null
  const { gl } = lease
  if (hardwareOnly && isSoftware(gl)) {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    lease.release()
    return null
  }
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as ParallelCompile | null
  const values = new Map<string, number[]>()
  let program: WebGLProgram | null = null
  let locations = new Map<string, WebGLUniformLocation | null>()
  let lost = false
  let disposed = false

  const onContextLost = () => {
    if (lost) return
    lost = true
    lease.release()
    onLost()
  }
  canvas.addEventListener('webglcontextlost', onContextLost)
  // The context can be gone a task before its event arrives, and then it hands out no objects.
  const gone = () => lost || disposed || gl.isContextLost()

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return shader
  }

  /** Waits for the driver without blocking a frame where it can compile in parallel, then reads the result. */
  const built = async (candidate: WebGLProgram, shaders: WebGLShader[]) => {
    while (parallel && !gl.getProgramParameter(candidate, parallel.COMPLETION_STATUS_KHR)) {
      await nextFrame()
      if (gone()) return false
    }
    return (
      shaders.every((shader) => gl.getShaderParameter(shader, gl.COMPILE_STATUS)) &&
      Boolean(gl.getProgramParameter(candidate, gl.LINK_STATUS))
    )
  }

  const uniform = (name: string, value: number[]) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program!, name))
    const location = locations.get(name) ?? null
    const [x = 0, y = 0, z = 0, w = 0] = value
    if (value.length === 1) gl.uniform1f(location, x)
    else if (value.length === 2) gl.uniform2f(location, x, y)
    else if (value.length === 3) gl.uniform3f(location, x, y, z)
    else gl.uniform4f(location, x, y, z, w)
  }

  return {
    canvas,
    async use(fragment) {
      if (gone()) return false
      const shaders = [compile(gl.VERTEX_SHADER, VERTEX), compile(gl.FRAGMENT_SHADER, fragment)]
      const candidate = gl.createProgram()!
      shaders.forEach((shader) => gl.attachShader(candidate, shader))
      gl.linkProgram(candidate)
      const ok = await built(candidate, shaders)
      if (gone()) return false
      shaders.forEach((shader) => gl.deleteShader(shader))
      if (!ok) {
        gl.deleteProgram(candidate)
        return false
      }
      if (program) gl.deleteProgram(program)
      program = candidate
      locations = new Map()
      gl.useProgram(program)
      return true
    },
    set(name, ...value) {
      values.set(name, value)
    },
    resize(width, height, ratio) {
      const size = drawingSize(width, height, ratio)
      if (canvas.width !== size.width) canvas.width = size.width
      if (canvas.height !== size.height) canvas.height = size.height
    },
    draw() {
      const { width, height } = canvas
      if (gone() || !program || width === 0 || height === 0) return
      gl.viewport(0, 0, width, height)
      uniform('u_size', [width, height])
      values.forEach((value, name) => uniform(name, value))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      if (disposed) return
      disposed = true
      canvas.removeEventListener('webglcontextlost', onContextLost)
      if (!lost) gl.getExtension('WEBGL_lose_context')?.loseContext()
      lease.release()
    },
  }
}

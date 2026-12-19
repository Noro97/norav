import { acquireGL, isSoftware } from '../acquire'
import { drawingSize } from '../stage'
import { COMPOSITE } from './composite'
import { SQUIRCLES } from './squircles'

const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  gl_Position = vec4(corner * 4.0 - 1.0, 0.0, 1.0);
}`

/** The page's canvas only puts the two drawings together, so it can be as sharp as the screen. */
const MAX_RATIO = 2
const MAX_CANVAS_PIXELS = 5_500_000

export type Values = Readonly<Record<string, readonly number[]>>

/** A box in CSS pixels, from the canvas's top left corner. */
export interface Box {
  left: number
  top: number
  width: number
  height: number
}

export interface HeroLayers {
  /**
   * Compiles the grid and the canvas's own pass, and `robot` with them, the shader of who stands in front.
   * Null if the context is gone or the grid won't build. A robot that won't is left out, and the grid stands alone.
   */
  ready(robot: string | null): Promise<{ hasRobot: boolean } | null>
  /** Sizes the canvas, and the robot's own buffer to at most `robotPixels`. Without a `robot` box it isn't drawn. */
  resize(width: number, height: number, ratio: number, robot: Box | null, robotPixels: number): void
  drawGrid(values: Values): void
  drawRobot(values: Values): void
  /** Both onto the canvas. */
  compose(values: Values): void
  dispose(): void
}

interface Pass {
  program: WebGLProgram
  shaders: WebGLShader[]
  locations: Map<string, WebGLUniformLocation | null>
}

interface Target {
  texture: WebGLTexture
  framebuffer: WebGLFramebuffer
  width: number
  height: number
}

type ParallelCompile = { COMPLETION_STATUS_KHR: number }

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

/**
 * The hero's drawing in the page's one context: the grid in a small buffer, the robot in one of its own
 * with the grid's light on its edges, and both on the canvas. Null if another piece holds the context,
 * the browser gives none, or the processor would do the drawing.
 */
export function createHeroLayers(canvas: HTMLCanvasElement, onLost: () => void): HeroLayers | null {
  const lease = acquireGL(canvas)
  if (!lease) return null
  const { gl } = lease
  const giveBack = () => {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    lease.release()
  }
  if (isSoftware(gl)) {
    giveBack()
    return null
  }
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as ParallelCompile | null
  let isLost = false
  let isDisposed = false
  const onContextLost = () => {
    if (isLost) return
    isLost = true
    lease.release()
    onLost()
  }
  canvas.addEventListener('webglcontextlost', onContextLost)
  const isGone = () => isLost || isDisposed || gl.isContextLost()

  const pass = (fragment: string): Pass => {
    const program = gl.createProgram()!
    const shaders = [
      [gl.VERTEX_SHADER, VERTEX] as const,
      [gl.FRAGMENT_SHADER, fragment] as const,
    ].map(([type, source]) => {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      return shader
    })
    gl.linkProgram(program)
    return { program, shaders, locations: new Map() }
  }
  const target = (): Target => {
    const texture = gl.createTexture()!
    const framebuffer = gl.createFramebuffer()!
    return { texture, framebuffer, width: 0, height: 0 }
  }
  const passes = { grid: pass(SQUIRCLES), composite: pass(COMPOSITE) }
  let robotPass: Pass | null = null
  const behind = target()
  const figure = target()
  let place: readonly number[] | null = null

  const size = (to: Target, width: number, height: number) => {
    if (to.width === width && to.height === height) return
    Object.assign(to, { width, height })
    gl.bindTexture(gl.TEXTURE_2D, to.texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR)
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to.texture, 0)
  }

  const draw = ({ program, locations }: Pass, to: Target | null, values: Values, textures: Record<string, WebGLTexture>) => {
    const { width, height } = to ?? canvas
    if (isGone() || width === 0 || height === 0) return
    const at = (name: string) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name))
      return locations.get(name) ?? null
    }
    gl.useProgram(program)
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.framebuffer ?? null)
    gl.viewport(0, 0, width, height)
    Object.entries(textures).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform1i(at(name), unit)
    })
    gl.uniform2f(at('u_size'), width, height)
    Object.entries(values).forEach(([name, [x = 0, y = 0, z = 0, w = 0, ...rest]]) => {
      const { length } = values[name]!
      if (length === 1) gl.uniform1f(at(name), x)
      else if (length === 2) gl.uniform2f(at(name), x, y)
      else if (length === 3) gl.uniform3f(at(name), x, y, z)
      else if (rest.length === 0) gl.uniform4f(at(name), x, y, z, w)
    })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  return {
    async ready(robot) {
      if (isGone()) return null
      if (robot) robotPass = pass(robot)
      const all = [...Object.values(passes), ...(robotPass ? [robotPass] : [])]
      for (const { program } of all) {
        while (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
          await nextFrame()
          if (isGone()) return null
        }
      }
      if (isGone()) return null
      const isBuilt = ({ program }: Pass) => Boolean(gl.getProgramParameter(program, gl.LINK_STATUS))
      all.forEach(({ shaders }) => shaders.forEach((shader) => gl.deleteShader(shader)))
      if (robotPass && !isBuilt(robotPass)) robotPass = null
      return Object.values(passes).every(isBuilt) ? { hasRobot: robotPass !== null } : null
    },
    resize(width, height, ratio, robot, robotPixels) {
      if (isGone() || width <= 0 || height <= 0) return
      const scale = Math.min(ratio, MAX_RATIO, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)))
      const next = { width: Math.round(width * scale), height: Math.round(height * scale) }
      if (canvas.width !== next.width) canvas.width = next.width
      if (canvas.height !== next.height) canvas.height = next.height
      const grid = drawingSize(width, height, ratio)
      size(behind, grid.width, grid.height)
      const isDrawn = robot && robot.width > 0 && robot.height > 0
      place = isDrawn ? [robot.left / width, 1 - (robot.top + robot.height) / height, robot.width / width, robot.height / height] : null
      if (!isDrawn) return
      const fit = Math.min(scale, Math.sqrt(robotPixels / (robot.width * robot.height)))
      size(figure, Math.round(robot.width * fit), Math.round(robot.height * fit))
    },
    drawGrid(values) {
      draw(passes.grid, behind, values, {})
    },
    drawRobot(values) {
      if (place && robotPass) draw(robotPass, figure, { ...values, u_place: place }, { u_behind: behind.texture })
    },
    compose(values) {
      const box = robotPass && place ? place : [0, 0, 0, 0]
      draw(passes.composite, null, { ...values, u_place: box }, { u_behind: behind.texture, u_robot: figure.texture })
    },
    dispose() {
      if (isDisposed) return
      isDisposed = true
      canvas.removeEventListener('webglcontextlost', onContextLost)
      if (isLost) lease.release()
      else giveBack()
    },
  }
}

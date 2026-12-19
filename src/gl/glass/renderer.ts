import { FIELD_SIZE } from './field'
import { FRAGMENT, VERTEX } from './shader'
import type { Frame } from './timeline'

export type Rgb = readonly [number, number, number]

export interface GlassColors {
  plate: Rgb
  ink: Rgb
  accent: Rgb
}

export interface GlassRenderer {
  /** Waits for the driver without blocking a frame, then says whether the program built. */
  ready(): Promise<boolean>
  /** Draws the frame with a tile `tile` buffer pixels a side in the middle of the canvas. */
  draw(frame: Frame, tile: number): void
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

/** The frame's plain numbers, by the uniform each one sets. */
const NUMBERS = {
  uPlateScale: 'plateScale',
  uShapeN: 'shapeN',
  uOptics: 'optics',
  uPlateAlpha: 'plateAlpha',
  uLogoHalf: 'logoHalf',
  uBold: 'bold',
  uHaze: 'haze',
  uFrost: 'frost',
  uDome: 'dome',
  uDrop: 'drop',
  uBare: 'bare',
  uReach: 'reach',
  uCornerOn: 'cornerOn',
  uDissolve: 'dissolve',
  uBevel: 'bevel',
} as const satisfies Record<string, keyof Frame>

/** Everything it makes belongs to the context, and goes when the context is handed back. */
export function createGlassRenderer(gl: WebGL2RenderingContext, field: Float32Array, colors: GlassColors): GlassRenderer {
  const { canvas } = gl
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null
  const program = gl.createProgram()
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  compile(gl.VERTEX_SHADER, VERTEX)
  compile(gl.FRAGMENT_SHADER, FRAGMENT)
  gl.linkProgram(program)

  const locations = new Map<string, WebGLUniformLocation | null>()
  const at = (name: string) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name))
    return locations.get(name) ?? null
  }

  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, FIELD_SIZE, FIELD_SIZE, 0, gl.RED, gl.FLOAT, field)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

  return {
    async ready() {
      while (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
        await nextFrame()
        if (gl.isContextLost()) return false
      }
      return Boolean(gl.getProgramParameter(program, gl.LINK_STATUS))
    },
    draw(frame, tile) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(program)
      gl.uniform1i(at('uField'), 0)
      gl.uniform2f(at('uCenter'), canvas.width / 2, canvas.height / 2)
      gl.uniform1f(at('uTile'), tile)
      for (const [uniform, key] of Object.entries(NUMBERS)) gl.uniform1f(at(uniform), frame[key])
      gl.uniform2f(at('uRipple'), ...frame.ripple)
      gl.uniform3f(at('uPlate'), ...colors.plate)
      gl.uniform3f(at('uInk'), ...colors.ink)
      gl.uniform3f(at('uAccent'), ...colors.accent)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}

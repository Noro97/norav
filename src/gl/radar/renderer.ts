import { MAX_SPRITES, writeSprites, type Traffic } from './contacts'
import { RINGS, SCALE, SPOKES, TRAIL } from './scope'
import { COMPOSITE, DOWN, QUAD_VERTEX, SCENE, SPRITE_FRAGMENT, SPRITE_VERTEX, UP } from './shaders'

/*
 * The passes of React Bits' Radar (reactbits.dev, (c) 2026 David Haz, LICENSE.md) at its own defaults:
 * the scope and its contacts into a float buffer, a bloom, and both onto the canvas.
 */
const BLOOM_LEVELS = 5
const CLUTTER = 0.35
const EXPOSURE = 1.5
const GLOW = 1
const GRAIN = 0.03
/** Without float buffers the light is kept in a quarter of its range, and there is no bloom. */
const BYTE_RANGE = 0.25

export type Rgb = readonly [number, number, number]

export interface Heat {
  x: number
  y: number
  level: number
}

export interface RadarRenderer {
  /** Waits for the driver without blocking a frame, then says whether every program built. */
  ready(): Promise<boolean>
  /** Sizes the buffer to a square box of `side` CSS pixels at `ratio` device pixels each. */
  resize(side: number, ratio: number): void
  draw(traffic: Traffic, heat: Heat): void
}

interface Pass {
  program: WebGLProgram
  at(name: string): WebGLUniformLocation | null
}

interface Target {
  texture: WebGLTexture
  framebuffer: WebGLFramebuffer
  size: number
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

/** Everything it makes belongs to the context, and goes when the context is handed back. */
export function createRadarRenderer(gl: WebGL2RenderingContext, colors: { accent: Rgb; ink: Rgb }): RadarRenderer {
  const { canvas } = gl
  const hasFloat = Boolean(gl.getExtension('EXT_color_buffer_float'))
  const range = hasFloat ? 1 : BYTE_RANGE
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null
  let view = { side: 0, ratio: 1 }

  const pass = (vertex: string, fragment: string): Pass => {
    const program = gl.createProgram()
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    compile(gl.VERTEX_SHADER, vertex)
    compile(gl.FRAGMENT_SHADER, fragment)
    // The corner comes first in every program; only the sprites have the other two.
    ;[vertex === QUAD_VERTEX ? 'aPosition' : 'aCorner', 'aSprite', 'aStyle'].forEach((name, index) =>
      gl.bindAttribLocation(program, index, name),
    )
    gl.linkProgram(program)
    const locations = new Map<string, WebGLUniformLocation | null>()
    return {
      program,
      at(name) {
        if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name))
        return locations.get(name) ?? null
      },
    }
  }
  const scene = pass(QUAD_VERTEX, SCENE)
  const sprite = pass(SPRITE_VERTEX, SPRITE_FRAGMENT)
  const down = pass(QUAD_VERTEX, DOWN)
  const up = pass(QUAD_VERTEX, UP)
  const composite = pass(QUAD_VERTEX, COMPOSITE)
  const programs = [scene, sprite, down, up, composite].map((each) => each.program)

  /** A vertex array whose attribute 0 is `corners`. */
  const corners = (points: readonly number[]) => {
    const array = gl.createVertexArray()
    gl.bindVertexArray(array)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    return array
  }
  const screen = corners([-1, -1, 3, -1, -1, 3])
  const sprites = corners([-1, -1, 1, -1, -1, 1, 1, 1])
  const instances = new Float32Array(MAX_SPRITES * 8)
  const instanceBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer)
  for (const attribute of [1, 2]) {
    gl.enableVertexAttribArray(attribute)
    gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 32, (attribute - 1) * 16)
    gl.vertexAttribDivisor(attribute, 1)
  }

  const target = (): Target => ({ texture: gl.createTexture(), framebuffer: gl.createFramebuffer(), size: 0 })
  const lit = target()
  const halves = Array.from({ length: BLOOM_LEVELS + 1 }, target)
  const sums = Array.from({ length: BLOOM_LEVELS }, target)

  const fit = (buffer: Target, size: number) => {
    if (buffer.size === size) return
    buffer.size = size
    gl.bindTexture(gl.TEXTURE_2D, buffer.texture)
    if (hasFloat) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, size, size, 0, gl.RGBA, gl.HALF_FLOAT, null)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer.framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, buffer.texture, 0)
  }

  const texture = ({ at }: Pass, name: string, unit: number, { texture: source }: Target) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, source)
    gl.uniform1i(at(name), unit)
  }

  const fill = (buffer: Target | null, size: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer?.framebuffer ?? null)
    gl.viewport(0, 0, size, size)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const drawScope = ({ sweep, cycle }: Traffic, heat: Heat) => {
    const { at } = scene
    gl.useProgram(scene.program)
    gl.uniform2f(at('uResolution'), canvas.width, canvas.height)
    gl.uniform1f(at('uScale'), SCALE)
    gl.uniform1f(at('uSweep'), sweep)
    gl.uniform1f(at('uCycle'), cycle)
    gl.uniform1f(at('uTrail'), TRAIL)
    gl.uniform1f(at('uRings'), RINGS)
    gl.uniform1f(at('uSpokes'), SPOKES)
    gl.uniform1f(at('uLine'), view.ratio)
    gl.uniform1f(at('uClutter'), CLUTTER)
    gl.uniform3f(at('uAccent'), ...colors.accent)
    gl.uniform3f(at('uInk'), ...colors.ink)
    gl.uniform3f(at('uHeat'), heat.x, heat.y, heat.level)
    gl.uniform1f(at('uRange'), range)
    gl.uniform1f(at('uPixel'), view.ratio)
    gl.bindVertexArray(screen)
    fill(lit, canvas.width)
  }

  const drawContacts = (traffic: Traffic) => {
    const count = writeSprites(traffic, 2 / (SCALE * view.side), instances)
    if (count === 0) return
    const { at } = sprite
    gl.useProgram(sprite.program)
    gl.uniform2f(at('uResolution'), canvas.width, canvas.height)
    gl.uniform1f(at('uScale'), SCALE)
    gl.uniform3f(at('uAccent'), ...colors.accent)
    gl.uniform1f(at('uRange'), range)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.bindVertexArray(sprites)
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, instances.subarray(0, count * 8), gl.DYNAMIC_DRAW)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
    gl.disable(gl.BLEND)
  }

  const drawBloom = () => {
    gl.useProgram(down.program)
    halves.forEach((half, level) => {
      const source = halves[level - 1] ?? lit
      fit(half, Math.max(1, level === 0 ? Math.round(view.side / 2) : source.size >> 1))
      gl.uniform2f(down.at('uTexel'), 1 / source.size, 1 / source.size)
      gl.uniform2f(down.at('uTarget'), half.size, half.size)
      texture(down, 'uSource', 0, source)
      fill(half, half.size)
    })
    gl.useProgram(up.program)
    for (let level = BLOOM_LEVELS - 1; level >= 0; level -= 1) {
      const from = sums[level + 1] ?? halves[BLOOM_LEVELS]!
      const base = halves[level]!
      const sum = sums[level]!
      fit(sum, base.size)
      gl.uniform2f(up.at('uTexel'), 1 / from.size, 1 / from.size)
      gl.uniform2f(up.at('uTarget'), sum.size, sum.size)
      texture(up, 'uSource', 0, from)
      texture(up, 'uBase', 1, base)
      fill(sum, sum.size)
    }
  }

  return {
    async ready() {
      while (parallel && !programs.every((each) => gl.getProgramParameter(each, parallel.COMPLETION_STATUS_KHR))) {
        await nextFrame()
        if (gl.isContextLost()) return false
      }
      return programs.every((each) => gl.getProgramParameter(each, gl.LINK_STATUS))
    },
    resize(side, ratio) {
      view = { side, ratio }
      const size = Math.max(1, Math.round(side * ratio))
      if (canvas.width === size) return
      canvas.width = size
      canvas.height = size
    },
    draw(traffic, heat) {
      fit(lit, canvas.width)
      drawScope(traffic, heat)
      drawContacts(traffic)
      gl.bindVertexArray(screen)
      if (hasFloat) drawBloom()
      const { at } = composite
      gl.useProgram(composite.program)
      gl.uniform2f(at('uResolution'), canvas.width, canvas.height)
      gl.uniform1f(at('uExposure'), EXPOSURE / range)
      gl.uniform1f(at('uGlow'), hasFloat ? GLOW : 0)
      gl.uniform1f(at('uGrain'), GRAIN)
      gl.uniform1f(at('uTime'), traffic.time % 1000)
      texture(composite, 'uScene', 0, lit)
      texture(composite, 'uBloom', 1, sums[0]!)
      fill(null, canvas.width)
    },
  }
}

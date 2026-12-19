import { vi } from 'vitest'

/*
 * jsdom has no WebGL, so these tests hand the helper a recorder: a WebGL2
 * context with only the calls the helper makes, each one logged, and switches
 * for the ways a real one fails: a shader that doesn't compile, a program
 * that doesn't link, a context that is lost.
 */

export interface FakeShader {
  type: number
  source: string
  deleted: boolean
}

export interface FakeProgram {
  shaders: FakeShader[]
  deleted: boolean
}

export interface FakeGL {
  readonly VERTEX_SHADER: number
  readonly FRAGMENT_SHADER: number
  readonly COMPILE_STATUS: number
  readonly LINK_STATUS: number
  readonly TRIANGLES: number
  /** Every call, by name, in order. */
  calls: { name: string; args: unknown[] }[]
  shaders: FakeShader[]
  programs: FakeProgram[]
  /** The last value each uniform was set to, by name. */
  uniforms: Record<string, number[]>
  /** Makes a shader fail to compile when its source contains this text. */
  failCompile: string | null
  failLink: boolean
  /** Makes only the program whose fragment shader contains this text fail to link. */
  failLinkOf: string | null
  /**
   * Offers KHR_parallel_shader_compile when set: a program reports itself
   * done only after this many polls of its completion status.
   */
  parallelPolls: number | null
  lost: boolean
  /** What draws it, as `RENDERER` reports. */
  renderer: string
  canvas: HTMLCanvasElement
  getExtension(name: string): unknown
  [method: string]: unknown
}

const COMPLETION_STATUS_KHR = 0x91b1

/** Calls the radar makes that a test only needs to survive. */
const QUIET = [
  'bindAttribLocation', 'createVertexArray', 'bindVertexArray', 'createBuffer', 'bindBuffer', 'bufferData',
  'enableVertexAttribArray', 'vertexAttribPointer', 'vertexAttribDivisor', 'createTexture', 'createFramebuffer',
  'bindTexture', 'texImage2D', 'texParameteri', 'bindFramebuffer', 'framebufferTexture2D', 'activeTexture',
  'uniform1i', 'enable', 'disable', 'blendFunc', 'drawArraysInstanced',
]

export function fakeGL(canvas: HTMLCanvasElement): FakeGL {
  const gl = {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    TRIANGLES: 0x0004,
    calls: [] as FakeGL['calls'],
    shaders: [] as FakeShader[],
    programs: [] as FakeProgram[],
    uniforms: {} as Record<string, number[]>,
    failCompile: null as string | null,
    failLink: false,
    failLinkOf: null as string | null,
    parallelPolls: null as number | null,
    lost: false,
    renderer: 'Apple GPU',
    canvas,
  } as FakeGL

  const record =
    <A extends unknown[], R>(name: string, body: (...args: A) => R) =>
    (...args: A): R => {
      gl.calls.push({ name, args })
      return body(...args)
    }

  Object.assign(gl, {
    // As in a browser: a lost context hands out no objects, and a method given null throws.
    createShader: record('createShader', (type: number) => {
      if (gl.lost) return null
      const shader: FakeShader = { type, source: '', deleted: false }
      gl.shaders.push(shader)
      return shader
    }),
    shaderSource: record('shaderSource', (shader: FakeShader | null, source: string) => {
      if (!shader) throw new TypeError('shaderSource: parameter 1 is not of type WebGLShader')
      shader.source = source
    }),
    compileShader: record('compileShader', () => {}),
    getShaderParameter: record(
      'getShaderParameter',
      (shader: FakeShader) => !(gl.failCompile !== null && shader.source.includes(gl.failCompile)),
    ),
    getShaderInfoLog: record('getShaderInfoLog', () => 'ERROR: 0:1: fake compile error'),
    deleteShader: record('deleteShader', (shader: FakeShader | null) => {
      if (shader) shader.deleted = true
    }),
    createProgram: record('createProgram', () => {
      const program: FakeProgram = { shaders: [], deleted: false }
      gl.programs.push(program)
      return program
    }),
    attachShader: record('attachShader', (program: FakeProgram, shader: FakeShader) => {
      program.shaders.push(shader)
    }),
    linkProgram: record('linkProgram', () => {}),
    getProgramParameter: record('getProgramParameter', (program: FakeProgram & { polls?: number }, pname: number) => {
      if (pname !== COMPLETION_STATUS_KHR) {
        const { failLinkOf } = gl
        return !gl.failLink && !(failLinkOf && program.shaders.some(({ source }) => source.includes(failLinkOf)))
      }
      program.polls = (program.polls ?? 0) + 1
      return program.polls > (gl.parallelPolls ?? 0)
    }),
    getProgramInfoLog: record('getProgramInfoLog', () => 'fake link error'),
    deleteProgram: record('deleteProgram', (program: FakeProgram | null) => {
      if (program) program.deleted = true
    }),
    useProgram: record('useProgram', () => {}),
    getUniformLocation: record('getUniformLocation', (_program: FakeProgram, name: string) => ({ name })),
    uniform1f: record('uniform1f', (location: { name: string } | null, x: number) => {
      if (location) gl.uniforms[location.name] = [x]
    }),
    uniform2f: record('uniform2f', (location: { name: string } | null, x: number, y: number) => {
      if (location) gl.uniforms[location.name] = [x, y]
    }),
    uniform3f: record('uniform3f', (location: { name: string } | null, x: number, y: number, z: number) => {
      if (location) gl.uniforms[location.name] = [x, y, z]
    }),
    uniform4f: record(
      'uniform4f',
      (location: { name: string } | null, x: number, y: number, z: number, w: number) => {
        if (location) gl.uniforms[location.name] = [x, y, z, w]
      },
    ),
    viewport: record('viewport', () => {}),
    drawArrays: record('drawArrays', () => {}),
    ...Object.fromEntries(QUIET.map((name) => [name, record(name, () => ({}))])),
    getParameter: () => gl.renderer,
    isContextLost: () => gl.lost,
    getExtension: (name: string) => {
      if (name === 'KHR_parallel_shader_compile') return gl.parallelPolls === null ? null : { COMPLETION_STATUS_KHR }
      if (name !== 'WEBGL_lose_context') return null
      return {
        loseContext: () => {
          gl.lost = true
          canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
        },
      }
    },
  })
  return gl
}

/** Each canvas gets its own fake on its first `getContext('webgl2')`, as a browser gives each canvas one context. */
export function installFakeGL() {
  const made = new Map<HTMLCanvasElement, FakeGL>()
  const options: unknown[] = []
  let refuse = false
  let setup: (gl: FakeGL) => void = () => {}
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
    kind: string,
    attributes?: unknown,
  ) {
    if (kind !== 'webgl2' || refuse) return null
    options.push(attributes)
    if (!made.has(this)) {
      const gl = fakeGL(this)
      setup(gl)
      made.set(this, gl)
    }
    return made.get(this) as unknown as RenderingContext
  } as typeof HTMLCanvasElement.prototype.getContext)
  return {
    contexts: () => [...made.values()],
    options,
    /** Sets up each context made from now on, before the code under test sees it. */
    configure(next: (gl: FakeGL) => void) {
      setup = next
    },
    /** The browser has no WebGL2 to give, as with a blocklisted GPU. */
    refuse(on = true) {
      refuse = on
    },
  }
}

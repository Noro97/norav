import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_PIXELS, MAX_PIXEL_RATIO, createStage, drawingSize, type Stage } from '../stage'
import { installFakeGL, type FakeGL } from './fake-gl'

const FRAGMENT = '#version 300 es\nprecision highp float;\nout vec4 color;\nvoid main() { color = vec4(1.0); }'
const OTHER = FRAGMENT.replace('vec4(1.0)', 'vec4(0.5)')

describe('drawingSize', () => {
  it('draws at the screen’s pixel ratio up to 1.5', () => {
    expect(drawingSize(400, 200, 1)).toEqual({ width: 400, height: 200 })
    expect(drawingSize(400, 200, 3)).toEqual({ width: 400 * MAX_PIXEL_RATIO, height: 200 * MAX_PIXEL_RATIO })
  })

  it('keeps a large box within its pixel budget, at its own proportions', () => {
    const { width, height } = drawingSize(2000, 1000, 2)
    expect(width * height).toBeLessThanOrEqual(MAX_PIXELS)
    expect(width / height).toBeCloseTo(2, 1)
  })

  it('draws nothing for an empty box', () => {
    expect(drawingSize(0, 300, 2)).toEqual({ width: 0, height: 0 })
  })
})

describe('createStage', () => {
  let fake: ReturnType<typeof installFakeGL>
  let stages: Stage[]
  let frames: FrameRequestCallback[]
  const onLost = vi.fn()

  const make = (canvas = document.createElement('canvas')) => {
    const stage = createStage(canvas, onLost)
    if (stage) stages.push(stage)
    return stage
  }
  const glOf = (stage: Stage) => fake.contexts().find((each) => each.canvas === stage.canvas) as FakeGL
  const called = (gl: FakeGL, name: string) => gl.calls.filter((call) => call.name === name)

  beforeEach(() => {
    fake = installFakeGL()
    stages = []
    frames = []
    onLost.mockReset()
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback))
  })
  afterEach(() => {
    stages.forEach((stage) => stage.dispose())
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('gets nothing while another piece holds the page’s context, or without WebGL2', () => {
    expect(make()).not.toBeNull()
    expect(make()).toBeNull()
    stages.splice(0).forEach((stage) => stage.dispose())
    fake.refuse()
    expect(make()).toBeNull()
  })

  it('compiles one fragment shader over a full-screen triangle and draws its three corners', async () => {
    const stage = make()!
    expect(await stage.use(FRAGMENT)).toBe(true)
    stage.resize(400, 200, 1)
    stage.draw()

    const gl = glOf(stage)
    const [vertex, fragment] = gl.shaders
    expect(vertex!.source).toContain('gl_VertexID')
    expect(fragment!.source).toBe(FRAGMENT)
    expect(called(gl, 'viewport').slice(-1)[0]!.args).toEqual([0, 0, 400, 200])
    expect(called(gl, 'drawArrays').slice(-1)[0]!.args).toEqual([gl.TRIANGLES, 0, 3])
  })

  it('sets each uniform by its name and size on every frame, so a new shader gets them too', async () => {
    const stage = make()!
    stage.set('u_light', 0.25, 0.5)
    stage.set('u_rust', 0.76, 0.17, 0.08)
    await stage.use(FRAGMENT)
    stage.resize(10, 10, 1)
    stage.draw()
    const gl = glOf(stage)
    expect(gl.uniforms).toMatchObject({ u_light: [0.25, 0.5], u_rust: [0.76, 0.17, 0.08] })

    gl.uniforms = {}
    await stage.use(OTHER)
    stage.draw()
    expect(gl.uniforms).toMatchObject({ u_light: [0.25, 0.5], u_rust: [0.76, 0.17, 0.08] })
  })

  it('sizes its buffer to the box at a capped pixel ratio, and draws nothing in an empty box', async () => {
    const stage = make()!
    await stage.use(FRAGMENT)
    stage.resize(300, 100, 2)
    expect([stage.canvas.width, stage.canvas.height]).toEqual([450, 150])

    stage.resize(0, 0, 2)
    stage.draw()
    expect(called(glOf(stage), 'drawArrays')).toHaveLength(0)
  })

  it('keeps the shader it had when the next one fails to compile or link, and frees what it made', async () => {
    const stage = make()!
    await stage.use(FRAGMENT)
    const gl = glOf(stage)
    gl.failCompile = 'vec4(0.5)'
    expect(await stage.use(OTHER)).toBe(false)
    gl.failCompile = null
    gl.failLink = true
    expect(await stage.use(OTHER)).toBe(false)

    expect(gl.programs.slice(1).every((program) => program.deleted)).toBe(true)
    expect(gl.shaders.slice(2).every((shader) => shader.deleted)).toBe(true)
    stage.resize(10, 10, 1)
    stage.draw()
    expect(called(gl, 'useProgram').slice(-1)[0]!.args[0]).toBe(gl.programs[0])
  })

  it('waits for a parallel compile without holding the frame, where the browser offers one', async () => {
    fake.configure((each) => (each.parallelPolls = 2))
    const stage = make()!
    const gl = glOf(stage)
    let done = false
    void stage.use(FRAGMENT).then(() => (done = true))
    await Promise.resolve()
    expect(done).toBe(false)
    expect(called(gl, 'getProgramParameter').some((call) => call.args[1] === gl.LINK_STATUS)).toBe(false)

    while (!done) {
      frames.splice(0).forEach((frame) => frame(0))
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    expect(called(gl, 'useProgram')).toHaveLength(1)
  })

  it('tells its owner once when the context is lost, and makes no WebGL call after', async () => {
    const stage = make()!
    await stage.use(FRAGMENT)
    const gl = glOf(stage)
    ;(gl.getExtension('WEBGL_lose_context') as { loseContext(): void }).loseContext()
    const before = gl.calls.length

    stage.resize(10, 10, 1)
    stage.draw()
    stage.set('u_light', 1, 1)
    expect(await stage.use(OTHER)).toBe(false)
    stage.dispose()
    gl.canvas.dispatchEvent(new Event('webglcontextlost'))

    expect(onLost).toHaveBeenCalledTimes(1)
    expect(gl.calls.length).toBe(before)
    expect(make()).not.toBeNull()
  })

  it('gives the context back when disposed, so the GPU frees it and another piece can have one', async () => {
    const stage = make()!
    await stage.use(FRAGMENT)
    stage.dispose()
    expect(glOf(stage).lost).toBe(true)
    expect(onLost).not.toHaveBeenCalled()
    expect(make()).not.toBeNull()
  })
})

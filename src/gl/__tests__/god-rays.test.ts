import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { acquireGL } from '../acquire'
import { start } from '../god-rays/motion'
import { installFakeGL, type FakeGL } from './fake-gl'

let fake: ReturnType<typeof installFakeGL>
let queue: FrameRequestCallback[]
let now: number
let root: HTMLElement
let resized: () => void
const handles: ReturnType<typeof start>[] = []

const run = (mode: 'full' | 'gentle' = 'full') => {
  const handle = start(root, { mode })
  handles.push(handle)
  handle.play()
  resized()
  return handle
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
async function frames(count: number, gap = 16.7) {
  for (let index = 0; index < count; index++) {
    await settle()
    now += gap
    queue.splice(0).forEach((callback) => callback(now))
  }
  await settle()
}
const gl = () => fake.contexts()[0] as FakeGL
const canvas = () => root.querySelector('canvas')
const draws = () => gl().calls.filter(({ name }) => name === 'drawArrays').length

beforeEach(() => {
  fake = installFakeGL()
  queue = []
  now = 1000
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => queue.push(callback))
  vi.stubGlobal('cancelAnimationFrame', () => {
    queue = []
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized = callback
      }
      observe() {}
      disconnect() {}
    },
  )
  root = document.createElement('div')
  Object.defineProperties(root, { clientWidth: { value: 1200 }, clientHeight: { value: 800 } })
  document.body.append(root)
})
afterEach(() => {
  handles.splice(0).forEach((handle) => handle.stop())
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("the hero's rays", () => {
  it('measure all but unseen, then go live, and move only while they play', async () => {
    const handle = run()
    await frames(20)
    expect(canvas()).toHaveAttribute('aria-hidden', 'true')
    expect(canvas()!.style.opacity).toBe('0.01')
    await frames(40)
    expect(canvas()!.style.opacity).toBe('1')
    expect(root.dataset.gl).toBe('live')
    const [before = 0] = gl().uniforms.u_time ?? []
    await frames(5)
    expect(gl().uniforms.u_time?.[0]).toBeGreaterThan(before)

    handle.pause()
    const drawn = draws()
    await frames(5)
    expect(draws()).toBe(drawn)
  })

  it('stand still in one frame under reduced motion, drawn again when the box changes', async () => {
    run('gentle')
    await frames(10)
    expect(root.dataset.gl).toBe('still')
    expect(canvas()!.style.opacity).toBe('1')
    expect(draws()).toBe(1)
    resized()
    expect(draws()).toBe(2)
  })

  it('stand still where the frames do not hold', async () => {
    run()
    await frames(60, 60)
    expect(root.dataset.gl).toBe('still')
    const drawn = draws()
    await frames(5, 60)
    expect(draws()).toBe(drawn)
  })

  it('leave the ground bare, and the context free, where the processor would draw them', () => {
    fake.configure((each) => {
      each.renderer = 'ANGLE (Google, Vulkan (SwiftShader Device))'
    })
    const handle = start(root, { mode: 'full' })
    handle.stop()
    expect(canvas()).toBeNull()
    const next = acquireGL(document.createElement('canvas'))
    expect(next).not.toBeNull()
    next?.release()
  })

  it('leave the ground bare when the shader does not build or the context is lost', async () => {
    fake.configure((each) => {
      each.failLink = true
    })
    run()
    await frames(3)
    expect(canvas()).toBeNull()

    fake.configure(() => {})
    run()
    await frames(60)
    expect(root.dataset.gl).toBe('live')
    canvas()!.dispatchEvent(new Event('webglcontextlost'))
    expect(canvas()).toBeNull()
    expect(root.dataset.gl).toBeUndefined()
  })

  it('stop while the shader is still compiling, and leave nothing behind', async () => {
    fake.configure((each) => {
      each.parallelPolls = 50
    })
    const handle = run()
    await frames(3)
    handle.stop()
    await frames(3)
    expect(canvas()).toBeNull()
    expect(draws()).toBe(0)
  })
})

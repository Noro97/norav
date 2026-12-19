import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { THEME_EVENT } from '@/content/theme'
import { acquireGL } from '../acquire'
import { start } from '../squircles/motion'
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

describe("the hero's squircles", () => {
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

  describe('near a mouse', () => {
    let words: HTMLElement
    const move = (clientX: number, clientY: number, pointerType = 'mouse') =>
      words.dispatchEvent(Object.assign(new Event('pointermove', { bubbles: true }), { pointerType, clientX, clientY }))
    const pointer = () => gl().uniforms.u_pointer ?? []

    beforeEach(() => {
      const section = document.createElement('section')
      words = document.createElement('p')
      document.body.append(section)
      section.append(root, words)
      root.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1200, height: 800 }) as DOMRect
    })

    it('light up where it came in over the words, and let go when it leaves', async () => {
      run()
      await frames(60)
      move(300, 600, 'touch')
      await frames(5)
      expect(pointer()[2]).toBe(0)

      move(300, 600)
      await frames(1)
      expect(pointer().slice(0, 2)).toEqual([0.25, 0.75])
      await frames(60)
      expect(pointer()[2]).toBeGreaterThan(0.9)

      words.parentElement!.dispatchEvent(new Event('pointerleave'))
      await frames(60)
      expect(pointer()[2]).toBeLessThan(0.1)
    })

    it('come back unlit after a pause', async () => {
      const handle = run()
      await frames(60)
      move(300, 600)
      await frames(60)
      handle.pause()
      move(300, 600)
      handle.play()
      await frames(1)
      expect(pointer()[2]).toBe(0)
    })

    it('listen only while they move: not where the frames drop, nor once stopped', async () => {
      const section = words.parentElement!
      const added = vi.spyOn(section, 'addEventListener')
      const removed = vi.spyOn(section, 'removeEventListener')
      const slow = run()
      await frames(60, 60)
      expect(added).not.toHaveBeenCalled()
      slow.stop()
      removed.mockClear()

      const handle = run()
      await frames(60)
      const listeners = added.mock.calls.map(([name, listener]) => [name, listener])
      expect(listeners.map(([name]) => name)).toEqual(['pointermove', 'pointerleave'])
      handle.stop()
      expect(removed.mock.calls.map(([name, listener]) => [name, listener])).toEqual(listeners)
    })
  })

  it("are drawn in the theme's colours, and again when a newer theme arrives", async () => {
    let lead = 'rgb(255, 102, 51)'
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (element) => ({ color: (element as HTMLElement).style.color === 'var(--color-primary-500)' ? lead : 'rgb(0, 0, 0)' }) as CSSStyleDeclaration,
    )
    const handle = run('gentle')
    await frames(5)
    expect(gl().uniforms.u_lead).toEqual([1, 0.4, 0.2])
    expect(root.querySelector('i')).toBeNull()

    lead = 'rgb(0, 51, 255)'
    const drawn = draws()
    window.dispatchEvent(new Event(THEME_EVENT))
    expect(draws()).toBe(drawn + 1)
    expect(gl().uniforms.u_lead).toEqual([0, 0.2, 1])

    handle.stop()
    window.dispatchEvent(new Event(THEME_EVENT))
    expect(draws()).toBe(drawn + 1)
  })
})

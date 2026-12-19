import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { THEME_EVENT } from '@/content/theme'
import { acquireGL } from '../acquire'
import { REST } from '../hero/gaze'
import { start } from '../hero/motion'
// Read here, so the scene's own import of it resolves at once.
import '../hero/robot'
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
/** The canvas is drawn last, from the grid's buffer and the robot's, so its passes count the frames. */
const draws = () => {
  const { calls } = gl()
  return calls.filter(({ name, args }, at) => name === 'bindFramebuffer' && args[1] === null && calls.slice(at).some((call) => call.name === 'drawArrays')).length
}
const passes = () => gl().calls.filter(({ name }) => name === 'drawArrays').length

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

describe("the hero's scene", () => {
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

  it('stands still where the frames do not hold, with the robot drawn small either', async () => {
    run()
    await frames(60, 60)
    expect(root.dataset.gl).toBeUndefined()
    await frames(60, 60)
    expect(root.dataset.gl).toBe('still')
    const drawn = draws()
    await frames(5, 60)
    expect(draws()).toBe(drawn)
  })

  it('moves at 30 frames a second where the browser allows no more, and draws nothing while it finds out', async () => {
    run()
    await frames(52, 33.3)
    const drawn = draws()
    await frames(15, 33.3)
    expect(draws()).toBe(drawn)
    expect(root.dataset.gl).toBeUndefined()
    await frames(10, 33.3)
    expect(root.dataset.gl).toBe('live')
    expect(draws()).toBeGreaterThan(drawn)
  })

  it('stands still where drawing it is what halves the frames', async () => {
    run()
    let before = 0
    for (let index = 0; index < 160; index++) {
      const isDrawing = draws() > before
      before = draws()
      await frames(1, isDrawing ? 33.3 : 16.7)
    }
    expect(root.dataset.gl).toBe('still')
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

      document.documentElement.dispatchEvent(new Event('pointerleave'))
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
      const added = vi.spyOn(window, 'addEventListener')
      const removed = vi.spyOn(window, 'removeEventListener')
      const moves = (spy: typeof added | typeof removed) => spy.mock.calls.filter(([name]) => name === 'pointermove').map(([, listener]) => listener)
      const slow = run()
      await frames(120, 60)
      expect(moves(added)).toEqual([])
      slow.stop()
      removed.mockClear()

      const handle = run()
      await frames(60)
      expect(moves(added)).toHaveLength(1)
      handle.stop()
      expect(moves(removed)).toEqual(moves(added))
    })
  })

  it("are drawn in the theme's colours, and again when a newer theme arrives", async () => {
    let lead = 'rgb(255, 102, 51)'
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (element) =>
        ({
          color: (element as HTMLElement).style.color === 'var(--color-primary-500)' ? lead : 'rgb(0, 0, 0)',
          getPropertyValue: () => '',
        }) as unknown as CSSStyleDeclaration,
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

  describe('with the robot', () => {
    let box: HTMLElement
    const pose = () => gl().uniforms.u_pose ?? []
    const eyes = () => gl().uniforms.u_eyes ?? []
    const move = (target: Element, clientX: number, clientY: number) =>
      target.dispatchEvent(Object.assign(new Event('pointermove', { bubbles: true }), { pointerType: 'mouse', clientX, clientY }))

    beforeEach(() => {
      const section = document.createElement('section')
      section.className = 'hero'
      box = document.createElement('div')
      box.dataset.robot = 'true'
      section.append(root, box, document.createElement('a'))
      document.body.append(section)
      root.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1200, height: 800 }) as DOMRect
      box.getBoundingClientRect = () => ({ left: 700, top: 0, width: 500, height: 663 }) as DOMRect
    })

    it('draws it in its own box, and holds the still picture’s pose until it is seen', async () => {
      run()
      await frames(20)
      expect(root.dataset.gl).toBeUndefined()
      expect(gl().uniforms.u_place).toEqual([700 / 1200, 1 - 663 / 800, 500 / 1200, 663 / 800])
      expect(pose()).toEqual([REST.yaw, REST.pitch, REST.yaw * 0.4, 0])
      expect(gl().uniforms.u_time).toEqual([14])
      expect(box).not.toHaveAttribute('data-drawn')
    })

    it('keeps the grid, and the still picture, where the robot’s shader won’t build', async () => {
      const handle = run()
      gl().failLinkOf = 'u_eyes'
      await frames(60)
      expect(root.dataset.gl).toBe('live')
      expect(box).not.toHaveAttribute('data-drawn')
      expect(gl().uniforms.u_eyes).toBeUndefined()
      expect(gl().uniforms.u_place).toEqual([0, 0, 0, 0])
      handle.stop()
    })

    it('takes the still picture’s place once seen, and gives it back', async () => {
      const handle = run()
      await frames(60)
      expect(root.dataset.gl).toBe('live')
      expect(box).toHaveAttribute('data-drawn')
      handle.stop()
      expect(box).not.toHaveAttribute('data-drawn')
    })

    it('turns it to the mouse, and has it smile at a link', async () => {
      run()
      await frames(60)
      move(root.parentElement!, 1190, 300)
      await frames(90)
      expect(pose()[0]).toBeGreaterThan(0.2)
      expect(eyes()[3]).toBe(0)

      move(root.parentElement!.querySelector('a')!, 100, 600)
      await frames(90)
      expect(pose()[0]).toBeLessThan(-0.5)
      expect(eyes()[3]).toBeGreaterThan(0.9)
    })

    it('knows the box before it draws, even where the observer is late', async () => {
      const handle = start(root, { mode: 'gentle' })
      handles.push(handle)
      handle.play()
      await frames(10)
      expect(gl().uniforms.u_dim).toHaveLength(3)
      expect(gl().uniforms.u_place).toEqual([700 / 1200, 1 - 663 / 800, 500 / 1200, 663 / 800])
    })

    it('draws the robot once under reduced motion, as the still picture has it', async () => {
      run('gentle')
      await frames(10)
      expect(passes()).toBe(3)
      expect(pose()).toEqual([REST.yaw, REST.pitch, REST.yaw * 0.4, 0])
    })
  })
})

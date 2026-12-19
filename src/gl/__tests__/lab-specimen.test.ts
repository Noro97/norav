import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { acquireGL } from '../acquire'
import { start } from '../lab-specimen'
import { installFakeGL, type FakeGL } from './fake-gl'

let fake: ReturnType<typeof installFakeGL>
let queue: Map<number, FrameRequestCallback>
let lastFrame: number
let now: number
let root: HTMLElement
const handles: ReturnType<typeof start>[] = []

const rect = (width: number, height: number, top = 0) =>
  ({ left: 0, top, right: width, bottom: top + height, width, height, x: 0, y: top, toJSON() {} }) as DOMRect

/** The prerendered box: a poster the shader maps itself onto. */
function box() {
  const element = document.createElement('div')
  const poster = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  poster.setAttribute('data-specimen-poster', '')
  element.append(poster)
  document.body.append(element)
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(rect(600, 400))
  vi.spyOn(poster, 'getBoundingClientRect').mockReturnValue(rect(600, 400))
  return element
}

const run = (mode: 'full' | 'gentle' = 'full', on = root) => {
  const handle = start(on, { mode })
  handles.push(handle)
  return handle
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
/** Runs `count` frames `gap` ms apart, letting any compile finish between them. */
async function frames(count: number, gap = 16.7) {
  for (let index = 0; index < count; index++) {
    now += gap
    const due = [...queue.values()]
    queue.clear()
    due.forEach((callback) => callback(now))
    await settle()
  }
}
const gl = () => fake.contexts()[0] as FakeGL
const canvas = () => root.querySelector('canvas')
const draws = () => gl().calls.filter((call) => call.name === 'drawArrays').length

function pointer(fine: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('pointer: fine') && fine }))
}

beforeEach(() => {
  fake = installFakeGL()
  queue = new Map()
  lastFrame = 0
  now = 1000
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    lastFrame += 1
    queue.set(lastFrame, callback)
    return lastFrame
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => queue.delete(id))
  pointer(true)
  root = box()
})
afterEach(() => {
  handles.splice(0).forEach((handle) => handle.stop())
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the Lab specimen', () => {
  it('starts nothing in the gentle form: the poster is the whole piece', () => {
    run('gentle').play()
    expect(canvas()).toBeNull()
    expect(fake.contexts()).toHaveLength(0)
  })

  it('measures all but unseen over the poster, hidden from screen readers, and shows once it holds its frames', async () => {
    run().play()
    expect(canvas()?.getAttribute('aria-hidden')).toBe('true')
    await frames(2)
    expect(draws()).toBeGreaterThan(0)
    // Not 0: at 0 the browser skips the GPU's work, and the measure would time nothing.
    expect(canvas()?.style.opacity).toBe('0.01')
    await frames(60)
    expect(canvas()?.style.opacity).toBe('1')
  })

  it('keeps the raymarched specimen where it holds its frames, then rests', async () => {
    run().play()
    await frames(60)
    expect(root.dataset.gl).toBe('specimen')
    expect(gl().programs).toHaveLength(1)
    expect(queue.size).toBe(0)
  })

  it('falls back to the contour field, and then to the poster, where frames drop', async () => {
    run().play()
    await frames(60, 60)
    expect(root.dataset.gl).toBe('contour')
    expect(gl().shaders.slice(-1)[0]!.source).toContain('fract(k')
    // The reader never saw the specimen it gave up, so nothing swaps in front of them.
    expect(canvas()?.style.opacity).toBe('0.01')

    await frames(60, 60)
    expect(root.dataset.gl).toBe('poster')
    expect(canvas()).toBeNull()
    const lease = acquireGL(document.createElement('canvas'))
    expect(lease).not.toBeNull()
    lease?.release()
  })

  it('keeps the specimen at a steady 30 frames where the browser allows no more', async () => {
    run().play()
    await frames(60, 33.3)
    // Nothing is drawn while the meter rests, and once as it shows: a box resized meanwhile is empty.
    const drawn = draws()
    await frames(15, 33.3)
    expect(draws()).toBe(drawn + 1)
    expect(root.dataset.gl).toBe('specimen')
    expect(canvas()?.style.opacity).toBe('1')
    expect(queue.size).toBe(0)
  })

  it('puts the poster back, quietly, when the browser takes the context away', async () => {
    const error = vi.spyOn(console, 'error')
    run().play()
    await frames(3)
    ;(gl().getExtension('WEBGL_lose_context') as { loseContext(): void }).loseContext()
    const calls = gl().calls.length
    await frames(5)

    expect(root.dataset.gl).toBe('poster')
    expect(canvas()).toBeNull()
    expect(gl().calls).toHaveLength(calls)
    expect(error).not.toHaveBeenCalled()
  })

  it('leaves a second piece its poster while the first holds the context', () => {
    run().play()
    const other = box()
    run('full', other).play()
    expect(other.querySelector('canvas')).toBeNull()
  })

  it('draws nothing while paused, and carries on when played again', async () => {
    const handle = run()
    handle.play()
    await frames(3)
    handle.pause()
    const before = draws()
    await frames(5)
    expect(draws()).toBe(before)

    handle.play()
    await frames(3)
    expect(draws()).toBeGreaterThan(before)
  })

  it('leaves the box as the server rendered it when stopped, and can be stopped twice', async () => {
    const handle = run()
    handle.play()
    await frames(3)
    handle.stop()
    handle.stop()
    expect(canvas()).toBeNull()
    expect(root.dataset.gl).toBeUndefined()
    expect(gl().lost).toBe(true)
    const lease = acquireGL(document.createElement('canvas'))
    expect(lease).not.toBeNull()
    lease?.release()
  })

  it('lights in rust where a mouse points, settles, and gives a finger no light', async () => {
    run().play()
    await frames(60)
    document.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 300, clientY: 200 }))
    await frames(40)
    expect(gl().uniforms.u_lamp![3]).toBeGreaterThan(0.9)
    expect(queue.size).toBe(0)

    handles.splice(0).forEach((handle) => handle.stop())
    pointer(false)
    run().play()
    await frames(60)
    document.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 300, clientY: 200 }))
    await frames(5)
    expect(fake.contexts().slice(-1)[0]!.uniforms.u_lamp![3]).toBe(0)
  })

  it('finds the box where the page has scrolled it, not where it started', async () => {
    run().play()
    await frames(60)
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(rect(600, 400, 500))
    vi.spyOn(root.querySelector('svg')!, 'getBoundingClientRect').mockReturnValue(rect(600, 400, 500))
    document.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 300, clientY: 700 }))
    await frames(40)
    expect(gl().uniforms.u_lamp![3]).toBeGreaterThan(0.9)
  })

  it('puts the light out while paused, so it comes back dark', async () => {
    const handle = run()
    handle.play()
    await frames(60)
    document.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 300, clientY: 200 }))
    await frames(40)
    handle.pause()
    document.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 300, clientY: 200 }))
    handle.play()
    await frames(3)
    expect(gl().uniforms.u_lamp![3]).toBe(0)
  })

  it('eases the light in after a rest, rather than snapping it on', async () => {
    run().play()
    await frames(60)
    await frames(30)
    document.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 300, clientY: 200 }))
    await frames(1)
    const on = gl().uniforms.u_lamp![3]!
    expect(on).toBeGreaterThan(0)
    expect(on).toBeLessThan(0.5)
  })

  it('puts the light out when the pointer leaves the window', async () => {
    run().play()
    await frames(60)
    document.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 300, clientY: 200 }))
    await frames(40)
    document.dispatchEvent(Object.assign(new Event('pointerout'), { relatedTarget: null }))
    await frames(40)
    expect(gl().uniforms.u_lamp![3]).toBe(0)
  })

  it('draws onto the poster where it sits, at a pixel ratio capped at 1.5', async () => {
    vi.stubGlobal('devicePixelRatio', 2)
    // A poster narrower than its box: 300 px wide, centred, so the drawing sits 100 px down.
    vi.spyOn(root.querySelector('svg')!, 'getBoundingClientRect').mockReturnValue({
      ...rect(300, 400),
      left: 150,
      right: 450,
      x: 150,
    })
    run().play()
    await frames(60)
    expect(canvas()?.width).toBe(900)
    expect(gl().uniforms.u_art).toEqual([225, 150, 0.75, 0])

    document.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 450, clientY: 200 }))
    await frames(40)
    expect(gl().uniforms.u_lamp![0]).toBeCloseTo(300, 0)
  })

  it('gives the poster back quietly when the context is gone before the browser says so', async () => {
    fake.configure((each) => (each.lost = true))
    run().play()
    await frames(5)
    expect(root.dataset.gl).toBe('poster')
    expect(canvas()).toBeNull()
  })

  it('falls back to the contour field when the specimen will not compile', async () => {
    fake.configure((each) => (each.failCompile = 'float vessel('))
    run().play()
    await frames(5)
    expect(root.dataset.gl).toBe('contour')
  })

  it('leaves nothing behind when stopped while the contour field compiles', async () => {
    fake.configure((each) => (each.parallelPolls = 3))
    const handle = run()
    handle.play()
    for (let frame = 0; frame < 120 && gl().programs.length < 2; frame++) await frames(1, 60)
    expect(gl().programs).toHaveLength(2)
    handle.stop()
    await frames(10, 60)
    expect(root.dataset.gl).toBeUndefined()
    expect(canvas()).toBeNull()
  })
})

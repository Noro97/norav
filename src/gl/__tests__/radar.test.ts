import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { acquireGL } from '../acquire'
import { createTraffic, MAX_SPRITES, PERIOD, writeSprites } from '../radar/contacts'
import { start } from '../radar/motion'
import { SWEEP_START } from '../radar/scope'
import { installFakeGL, type FakeGL } from './fake-gl'

const FRAME = 1 / 60

describe("the radar's contacts", () => {
  const play = (traffic: ReturnType<typeof createTraffic>, seconds: number) => {
    for (let time = 0; time < seconds; time += FRAME) traffic.advance(FRAME)
  }

  it('takes the sweep on from where the still scope has it, and round in six seconds', () => {
    const traffic = createTraffic()
    expect(traffic.sweep).toBe(SWEEP_START)
    play(traffic, PERIOD / 2)
    expect(traffic.sweep).toBeCloseTo(SWEEP_START + Math.PI, 1)
    play(traffic, PERIOD / 2)
    expect(traffic.sweep).toBeCloseTo(SWEEP_START, 1)
    expect(traffic.cycle).toBe(1)
  })

  it('marks every contact once the sweep has been round, and shows none before', () => {
    const traffic = createTraffic()
    const out = new Float32Array(MAX_SPRITES * 8)
    expect(writeSprites(traffic, 0.01, out)).toBe(0)
    play(traffic, PERIOD * 1.1)
    expect(traffic.contacts.every((contact) => contact.echoes.length > 0)).toBe(true)
    expect(writeSprites(traffic, 0.01, out)).toBeGreaterThanOrEqual(6)
  })

  it('keeps its contacts on the scope and its sprites within the buffer', () => {
    const traffic = createTraffic()
    traffic.cursor = { ...traffic.cursor, x: 0.3, y: 0.3, isInside: true }
    play(traffic, 120)
    for (const { x, y } of traffic.contacts) expect(Math.hypot(x, y)).toBeLessThan(1)
    expect(traffic.cursor.echoes).toHaveLength(4)
    expect(writeSprites(traffic, 0.01, new Float32Array(MAX_SPRITES * 8))).toBeLessThanOrEqual(MAX_SPRITES)
  })
})

describe('the radar', () => {
  let fake: ReturnType<typeof installFakeGL>
  let queue: FrameRequestCallback[]
  let now: number
  let root: HTMLElement
  const handles: ReturnType<typeof start>[] = []

  const run = (mode: 'full' | 'gentle' = 'full') => {
    const handle = start(root, { mode })
    handles.push(handle)
    handle.play()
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
    root = document.createElement('div')
    Object.defineProperty(root, 'clientWidth', { value: 600 })
    document.body.append(root)
  })
  afterEach(() => {
    handles.splice(0).forEach((handle) => handle.stop())
    document.body.replaceChildren()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('asks for no context under reduced motion: the still scope is the whole piece', () => {
    run('gentle')
    expect(canvas()).toBeNull()
    expect(fake.contexts()).toHaveLength(0)
  })

  it('leaves the scope still, and the context free, where the processor would draw it', () => {
    fake.configure((each) => {
      each.renderer = 'ANGLE (Google, Vulkan (SwiftShader Device))'
    })
    run()
    expect(canvas()).toBeNull()
    const next = acquireGL(document.createElement('canvas'))
    expect(next).not.toBeNull()
    next?.release()
  })

  it('measures all but unseen, then goes live, and draws only while it plays', async () => {
    const handle = run()
    await frames(20)
    expect(canvas()).toHaveAttribute('aria-hidden', 'true')
    expect(canvas()!.style.opacity).toBe('0.01')
    expect(root.dataset.gl).toBeUndefined()
    await frames(40)
    expect(canvas()!.style.opacity).toBe('1')
    expect(root.dataset.gl).toBe('live')

    handle.pause()
    const drawn = draws()
    await frames(5)
    expect(draws()).toBe(drawn)
    handle.play()
    await frames(5)
    expect(draws()).toBeGreaterThan(drawn)
  })

  it('goes live at a steady 30 frames where the browser allows no more', async () => {
    run()
    await frames(80, 33.3)
    expect(root.dataset.gl).toBe('live')
  })

  it('gives the still scope back when the frames do not hold', async () => {
    run()
    await frames(130, 60)
    expect(canvas()).toBeNull()
    expect(root.dataset.gl).toBeUndefined()
  })

  it('gives the still scope back when the context is lost, or a program does not link', async () => {
    run()
    await frames(60)
    expect(root.dataset.gl).toBe('live')
    canvas()!.dispatchEvent(new Event('webglcontextlost'))
    expect(canvas()).toBeNull()
    expect(root.dataset.gl).toBeUndefined()

    fake.configure((each) => {
      each.failLink = true
    })
    run()
    await frames(3)
    expect(canvas()).toBeNull()
  })

  it('keeps the scope still and frees the context when it is lost as it is given', () => {
    fake.configure((each) => {
      each.lost = true
    })
    run()
    expect(canvas()).toBeNull()
    const next = acquireGL(document.createElement('canvas'))
    expect(next).not.toBeNull()
    next?.release()
  })

  it('stops while its programs are still compiling, and leaves nothing behind', async () => {
    fake.configure((each) => {
      each.parallelPolls = 50
    })
    const handle = run()
    await frames(3)
    handle.stop()
    await frames(3)
    expect(canvas()).toBeNull()
    expect(draws()).toBe(0)
    expect(gl().lost).toBe(true)
  })
})

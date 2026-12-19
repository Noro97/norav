import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { acquireGL } from '../acquire'
import { signedDistances } from '../glass/field'
import { start } from '../glass/motion'
import { END, frameAt, LOGO_AT_REST, OUTRO, spring } from '../glass/timeline'
import { installFakeGL, type FakeGL } from './fake-gl'

// jsdom draws no 2D canvas, so the logo's field is stood in for; `signedDistances` has its own tests.
const logoField = vi.hoisted(() => vi.fn())
vi.mock('../glass/field', async (original) => ({
  ...(await original<typeof import('../glass/field')>()),
  logoField,
}))

describe("the logo's field", () => {
  it('holds the distance to the edge, positive outside the shape and negative within', () => {
    const size = 16
    const isInside = (x: number, y: number) => x >= 4 && x < 12 && y >= 4 && y < 12
    const pixels = new Uint8ClampedArray(size * size * 4)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) pixels[(y * size + x) * 4 + 3] = isInside(x, y) ? 255 : 0
    const field = signedDistances(pixels, size)
    const at = (x: number, y: number) => field[y * size + x]! * size

    expect(at(0, 8)).toBeCloseTo(4)
    expect(at(1, 0)).toBeCloseTo(5)
    expect(at(4, 8)).toBeCloseTo(-1)
    expect(at(7, 7)).toBeCloseTo(-4)
  })

  it('reads a texel the edge crosses by how much of it is covered', () => {
    const size = 9
    const along = (coverage: number) => {
      const pixels = new Uint8ClampedArray(size * size * 4)
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) pixels[(y * size + x) * 4 + 3] = x < 4 ? 255 : x === 4 ? coverage * 255 : 0
      return [3, 4, 5].map((x) => signedDistances(pixels, size)[4 * size + x]! * size)
    }
    // The more of it is covered, the further the edge is to the right, so the less far out it is.
    expect(along(0.2)[1]).toBeCloseTo(0.3, 1)
    expect(along(0.8)[1]).toBeCloseTo(-0.3, 1)
    const [within, , outside] = along(0.5)
    expect(within).toBeCloseTo(-1, 1)
    expect(outside).toBeCloseTo(1, 1)
  })
})

describe("the glass's timeline", () => {
  it('springs to its end without passing it', () => {
    const values = Array.from({ length: 200 }, (_, index) => spring(index / 100, 0.5))
    expect(values[0]).toBe(0)
    expect(values.every((value, index) => value <= 1 && value >= (values[index - 1] ?? 0))).toBe(true)
    expect(values[values.length - 1]).toBeCloseTo(1, 5)
  })

  it('begins and ends on the still logo: bare, sharp, at its own size, with no glass', () => {
    for (const frame of [frameAt(-OUTRO), frameAt(END)]) {
      expect(frame).toMatchObject({ bare: 1, haze: 0 })
      expect(frame.plateAlpha).toBeCloseTo(0, 6)
      expect(frame.logoHalf).toBeCloseTo(LOGO_AT_REST, 3)
      expect(frame.bold).toBeCloseTo(0, 4)
    }
  })

  it('shows the logo only through the glass while the glass holds it', () => {
    expect(frameAt(0.75)).toMatchObject({ bare: 0, plateAlpha: 1, optics: 1 })
  })

  it('never jumps from one frame to the next', () => {
    const step = 1 / 120
    for (let time = step; time < END; time += step) {
      const [from, to] = [frameAt(time - step), frameAt(time)]
      for (const key of ['plateScale', 'logoHalf', 'optics', 'bare', 'reach'] as const) {
        expect(Math.abs(to[key] - from[key]), `${key} at ${time.toFixed(3)}`).toBeLessThan(0.1)
      }
    }
  })
})

describe("the logo's glass", () => {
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
  const settle = () => Promise.resolve().then(() => Promise.resolve())
  async function frames(count: number, gap = 16.7) {
    for (let index = 0; index < count; index++) {
      await settle()
      now += gap
      queue.splice(0).forEach((callback) => callback(now))
    }
    await settle()
  }
  const framesIn = (seconds: number) => frames(Math.ceil(seconds * 60) + 2)
  const gl = () => fake.contexts()[0] as FakeGL
  const canvas = () => root.querySelector('canvas')
  const logo = () => root.querySelector('svg')!
  const draws = () => gl().calls.filter(({ name }) => name === 'drawArrays').length
  const isGlass = () => canvas()?.style.opacity === '1' && logo().style.opacity === '0'
  const isStanding = () => logo().style.opacity === '' && canvas()?.style.opacity !== '1'

  const expectFreeContext = () => {
    const next = acquireGL(document.createElement('canvas'))
    expect(next).not.toBeNull()
    next?.release()
  }

  beforeEach(() => {
    logoField.mockReturnValue(new Float32Array(4))
    fake = installFakeGL()
    queue = []
    now = 1000
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => queue.push(callback))
    vi.stubGlobal('cancelAnimationFrame', () => {
      queue = []
    })
    root = document.createElement('div')
    root.innerHTML = '<svg></svg>'
    document.body.append(root)
  })
  afterEach(() => {
    handles.splice(0).forEach((handle) => handle.stop())
    document.body.replaceChildren()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('asks for no context under reduced motion: the still logo is the whole piece', () => {
    run('gentle')
    expect(canvas()).toBeNull()
    expect(fake.contexts()).toHaveLength(0)
  })

  it('leaves the logo still, and the context free, where the processor would draw it', () => {
    fake.configure((each) => {
      each.renderer = 'ANGLE (Google, Vulkan (SwiftShader Device))'
    })
    run()
    expect(canvas()).toBeNull()
    expectFreeContext()
  })

  it('measures all but unseen over the logo, then plays once and leaves the logo standing', async () => {
    run()
    await frames(20)
    expect(canvas()).toHaveAttribute('aria-hidden', 'true')
    expect(canvas()!.style.opacity).toBe('0.01')
    expect(isStanding()).toBe(true)
    await frames(40)
    expect(isGlass()).toBe(true)
    expect(root.dataset.gl).toBe('live')

    await framesIn(OUTRO + END)
    expect(isStanding()).toBe(true)
    const drawn = draws()
    await frames(10)
    expect(draws()).toBe(drawn)
  })

  it('plays again at a click on the standing logo', async () => {
    run()
    await frames(60)
    await framesIn(OUTRO + END)
    expect(isStanding()).toBe(true)
    logo().dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await frames(3)
    expect(isGlass()).toBe(true)
  })

  it('a click while the glass plays changes nothing', async () => {
    run()
    await frames(60)
    await framesIn(OUTRO + 0.75)
    const before = gl().uniforms.uPlateAlpha
    root.click()
    await frames(1)
    expect(gl().uniforms.uPlateAlpha).toEqual(before)
  })

  it('puts the logo back when it leaves the screen, and plays from the start when it returns', async () => {
    const handle = run()
    await frames(70)
    expect(isGlass()).toBe(true)
    handle.pause()
    expect(isStanding()).toBe(true)
    const drawn = draws()
    await frames(5)
    expect(draws()).toBe(drawn)
    handle.play()
    await frames(3)
    expect(isGlass()).toBe(true)
  })

  it('gives the still logo back when the frames do not hold', async () => {
    run()
    await frames(130, 60)
    expect(canvas()).toBeNull()
    expect(isStanding()).toBe(true)
  })

  it('draws at the size and sharpness it is shown, and keeps the glass whole through a resize', async () => {
    let resized = () => {}
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) {
        resized = callback
      }
      observe() {}
      disconnect() {}
    })
    vi.stubGlobal('devicePixelRatio', 2)
    let width = 100
    logo().getBoundingClientRect = () => ({ width }) as DOMRect
    run()
    const tile = () => gl().uniforms.uTile![0]!
    expect(canvas()!.width).toBe(Math.round((100 / LOGO_AT_REST) * 1.6 * 2))
    await frames(70)
    expect(tile() * LOGO_AT_REST).toBeCloseTo(200, 0)

    width = 50
    const drawn = draws()
    resized()
    expect(canvas()!.width).toBe(Math.round((50 / LOGO_AT_REST) * 1.6 * 2))
    expect(draws()).toBe(drawn + 1)
    expect(tile() * LOGO_AT_REST).toBeCloseTo(100, 0)

    // However large the logo, the buffer stays within its limit.
    width = 4000
    resized()
    expect(canvas()!.width ** 2).toBeLessThanOrEqual(1_110_000)
  })

  it('tries once more at one pixel to one before it gives up on a sharp screen', async () => {
    vi.stubGlobal('devicePixelRatio', 2)
    logo().getBoundingClientRect = () => ({ width: 100 }) as DOMRect
    run()
    const sharp = canvas()!.width
    await frames(52, 60)
    expect(canvas()!.width).toBe(Math.round(sharp / 2))
    expect(root.dataset.gl).toBeUndefined()
    await frames(60)
    expect(root.dataset.gl).toBe('live')
  })

  it('gives the still logo back, and the context, when the context is lost while it plays', async () => {
    run()
    await frames(70)
    expect(isGlass()).toBe(true)
    canvas()!.dispatchEvent(new Event('webglcontextlost'))
    expect(canvas()).toBeNull()
    expect(logo().style.opacity).toBe('')
    expect(root.dataset.gl).toBeUndefined()
    expectFreeContext()
  })

  it('keeps the logo still, and frees the context, when the program does not link or the field cannot be drawn', async () => {
    fake.configure((each) => {
      each.failLink = true
    })
    run()
    expect(canvas()).not.toBeNull()
    await frames(3)
    expect(canvas()).toBeNull()
    expectFreeContext()

    logoField.mockImplementation(() => {
      throw new Error('no 2D canvas')
    })
    run()
    expect(canvas()).toBeNull()
    expectFreeContext()
  })

  it('keeps the logo still and frees the context when it is lost as it is given', () => {
    fake.configure((each) => {
      each.lost = true
    })
    run()
    expect(canvas()).toBeNull()
    expectFreeContext()
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hangOf, placeOf, start } from '../lab-belt'

const CARD = 200
const STEP = 220
const COUNT = 10
const SCREEN = 1000

describe('placeOf', () => {
  it('leaves the belt as it came before it has run', () => {
    expect(placeOf(20, 0, STEP, STEP * COUNT)).toBe(20)
  })

  it('takes a card that has left on the left round to the right, and the other way', () => {
    const length = STEP * COUNT
    expect(placeOf(0, -STEP + 1, STEP, length)).toBe(-STEP + 1)
    expect(placeOf(0, -STEP - 1, STEP, length)).toBe(length - STEP - 1)
    expect(placeOf(length - STEP, 1, STEP, length)).toBe(-STEP + 1)
  })

  it('keeps every card a step from the next, however far the belt has run', () => {
    const places = Array.from({ length: COUNT }, (_, index) => placeOf(index * STEP, -98_765, STEP, STEP * COUNT)).sort((a, b) => a - b)
    for (const [index, place] of places.slice(1).entries()) expect(place - places[index]!).toBeCloseTo(STEP)
  })
})

describe('hangOf', () => {
  it('holds the middle card level and hangs the two sides alike, turned apart', () => {
    expect(hangOf(0.5)).toEqual({ drop: 0, turn: 0 })
    const [left, right] = [hangOf(0.1), hangOf(0.9)]
    expect(left.drop).toBeCloseTo(right.drop)
    expect(left.turn).toBeCloseTo(-right.turn)
    expect(right.turn).toBeGreaterThan(0)
  })
})

describe('the belt', () => {
  let root: HTMLElement
  let frames: FrameRequestCallback[]
  let now: number

  const belt = () => root.querySelector<HTMLElement>('[data-belt]')!
  const cards = () => [...belt().children] as HTMLElement[]
  const link = (index: number) => cards()[index]!.querySelector('a')!
  const across = (card: HTMLElement) => Number(/translate3d\((-?[\d.]+)px/.exec(card.style.transform)?.[1])
  /** Runs the belt for this long, sixty frames a second. */
  const run = (ms: number) => {
    for (const end = now + ms; now < end; now += 1000 / 60) frames.splice(0).forEach((frame) => frame(now))
  }
  const point = (type: string, clientX: number, extra: object = {}) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, button: 0, detail: 1 })
    Object.entries({ pointerId: 1, isPrimary: true, pointerType: 'mouse', ...extra }).forEach(([key, value]) => Object.defineProperty(event, key, { value }))
    return event
  }

  const build = (count: number) => {
    root.innerHTML = `<ul data-belt>${Array.from({ length: count }, (_, index) => `<li><img loading="lazy"><a href="#card-${index}">Card</a></li>`).join('')}</ul>`
    Object.defineProperties(belt(), {
      clientWidth: { value: SCREEN },
      scrollWidth: { value: count * STEP },
      setPointerCapture: { value: () => {} },
    })
    cards().forEach((card, index) => Object.defineProperties(card, { offsetLeft: { value: index * STEP }, offsetWidth: { value: CARD } }))
  }

  beforeEach(() => {
    root = document.createElement('div')
    document.body.append(root)
    frames = []
    now = 0
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame))
    vi.stubGlobal('cancelAnimationFrame', () => { frames = [] })
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    build(COUNT)
  })
  afterEach(() => {
    root.remove()
    vi.unstubAllGlobals()
  })

  it('changes nothing for a reader who asked for less motion: the row scrolls, as the page came', () => {
    const before = root.innerHTML
    const handle = start(root, { mode: 'gentle' })
    handle.play()
    run(500)
    expect(root.innerHTML).toBe(before)
    handle.stop()
  })

  it('leaves a row too short to go round as it is', () => {
    build(5)
    const before = root.innerHTML
    start(root, { mode: 'full' }).play()
    run(500)
    expect(root.innerHTML).toBe(before)
  })

  it('moves to the left once played, holds when paused, and never adds a card', () => {
    const handle = start(root, { mode: 'full' })
    expect(across(cards()[3]!)).toBe(0)
    handle.play()
    run(2000)
    const moved = across(cards()[3]!)
    expect(moved).toBeLessThan(-30)
    handle.pause()
    run(1000)
    expect(across(cards()[3]!)).toBe(moved)
    expect(cards()).toHaveLength(COUNT)
  })

  it('comes to a stop under the pointer, and goes on when it leaves', () => {
    start(root, { mode: 'full' }).play()
    run(1000)
    belt().dispatchEvent(point('pointerenter', 500))
    run(4000)
    const held = across(cards()[3]!)
    run(1000)
    expect(across(cards()[3]!)).toBe(held)
    belt().dispatchEvent(point('pointerleave', 500))
    run(1000)
    expect(across(cards()[3]!)).toBeLessThan(held)
  })

  it('follows a hand that pulls it, and the card under the hand does not open', () => {
    start(root, { mode: 'full' })
    link(3).dispatchEvent(point('pointerdown', 500))
    link(3).dispatchEvent(point('pointermove', 540))
    expect(across(cards()[3]!)).toBe(40)
    expect(belt().dataset.pulled).toBe('')
    link(3).dispatchEvent(point('pointerup', 540))
    expect(belt().dataset.pulled).toBeUndefined()
    const click = point('click', 540)
    link(3).dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
  })

  it('takes a press that barely moved for a press', () => {
    start(root, { mode: 'full' })
    link(3).dispatchEvent(point('pointerdown', 500))
    link(3).dispatchEvent(point('pointermove', 503))
    link(3).dispatchEvent(point('pointerup', 503))
    const click = point('click', 503)
    link(3).dispatchEvent(click)
    expect(click.defaultPrevented).toBe(false)
    expect(across(cards()[3]!)).toBe(0)
  })

  it('allows a finger more shake than a mouse', () => {
    start(root, { mode: 'full' })
    link(3).dispatchEvent(point('pointerdown', 500, { pointerType: 'touch' }))
    link(3).dispatchEvent(point('pointermove', 508, { pointerType: 'touch' }))
    expect(across(cards()[3]!)).toBe(0)
    link(3).dispatchEvent(point('pointermove', 512, { pointerType: 'touch' }))
    expect(across(cards()[3]!)).toBe(12)
  })

  it('stays where a finger leaves it, until it is next on screen', () => {
    const handle = start(root, { mode: 'full' })
    handle.play()
    const touch = (type: string, x: number) => link(3).dispatchEvent(point(type, x, { pointerType: 'touch' }))
    touch('pointerdown', 500)
    touch('pointermove', 460)
    touch('pointerup', 460)
    run(4000)
    const left = across(cards()[3]!)
    run(2000)
    expect(across(cards()[3]!)).toBe(left)
    handle.pause()
    handle.play()
    run(1000)
    expect(across(cards()[3]!)).toBeLessThan(left)
  })

  it('holds from the start under a pointer that was already there', () => {
    vi.spyOn(belt(), 'matches').mockReturnValue(true)
    start(root, { mode: 'full' }).play()
    run(3000)
    expect(across(cards()[3]!)).toBe(0)
  })

  it('scrolls sideways with the wheel and leaves the page its own scroll', () => {
    start(root, { mode: 'full' })
    const down = new WheelEvent('wheel', { deltaY: 80, deltaX: 3, cancelable: true })
    belt().dispatchEvent(down)
    expect(down.defaultPrevented).toBe(false)
    const aside = new WheelEvent('wheel', { deltaX: 80, cancelable: true })
    belt().dispatchEvent(aside)
    expect(aside.defaultPrevented).toBe(true)
    expect(across(cards()[3]!)).toBe(-80)
    belt().dispatchEvent(new WheelEvent('wheel', { deltaX: 3, deltaMode: WheelEvent.DOM_DELTA_LINE, cancelable: true }))
    expect(across(cards()[3]!)).toBe(-128)
  })

  it('brings a card focused from the keyboard to the middle', () => {
    start(root, { mode: 'full' })
    const target = link(8)
    vi.spyOn(belt(), 'querySelector').mockReturnValue(target)
    target.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    expect(8 * STEP + across(cards()[8]!)).toBe((SCREEN - CARD) / 2)
  })

  it('leaves the row as the page came when it stops', () => {
    const handle = start(root, { mode: 'full' })
    handle.play()
    run(1000)
    handle.stop()
    expect(belt().dataset.moving).toBeUndefined()
    expect(cards().every((card) => card.style.transform === '')).toBe(true)
    link(3).dispatchEvent(point('pointerdown', 500))
    link(3).dispatchEvent(point('pointermove', 600))
    expect(cards()[3]!.style.transform).toBe('')
  })
})

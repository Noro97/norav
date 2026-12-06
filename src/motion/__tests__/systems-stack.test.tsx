import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SystemsDrawing } from '@/components/sections/hero/SystemsStack'
import { start } from '../lazy/systems-stack'

/*
 * jsdom has no Web Animations, so `animate` is a recorder: each call returns
 * an animation that keeps its play state and rate, and the tests read what
 * was animated, how, and what state it was left in.
 */
interface FakeAnimation {
  target: Element
  keyframes: Keyframe[]
  options: KeyframeAnimationOptions
  playState: AnimationPlayState
  playbackRate: number
  play(): void
  pause(): void
  cancel(): void
  updatePlaybackRate(rate: number): void
  addEventListener(type: string, listener: () => void): void
  /** What the browser does when an animation reaches its end. */
  finish(): void
}

let animations: FakeAnimation[]

function fakeAnimate(this: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
  const animation: FakeAnimation = {
    target: this,
    keyframes,
    options,
    playState: 'running',
    playbackRate: 1,
    play() {
      this.playState = 'running'
    },
    pause() {
      this.playState = 'paused'
    },
    cancel() {
      this.playState = 'idle'
    },
    updatePlaybackRate(rate) {
      this.playbackRate = rate
    },
    addEventListener(type, listener) {
      if (type === 'finish') finishListeners.push(listener)
    },
    finish() {
      this.playState = 'finished'
      finishListeners.forEach((listener) => listener())
    },
  }
  const finishListeners: (() => void)[] = []
  animations.push(animation)
  return animation
}

function finePointer(on: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: on && query === '(hover: hover) and (pointer: fine)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

const moves = (animation: FakeAnimation) => animation.keyframes.some((frame) => 'transform' in frame)
const isPacket = (animation: FakeAnimation) => animation.target.hasAttribute('data-packet')
const isPlane = (animation: FakeAnimation) => animation.target.hasAttribute('data-plane')
const isGlow = (animation: FakeAnimation) => animation.target.hasAttribute('data-glow')

function drawing() {
  const { container } = render(
    <div>
      <SystemsDrawing />
    </div>,
  )
  return container.firstElementChild as HTMLElement
}

const hover = (root: HTMLElement, type: 'pointerenter' | 'pointerleave') => root.dispatchEvent(new Event(type))
const finishTravel = () => animations.filter((animation) => isPacket(animation) || isGlow(animation)).forEach((animation) => animation.finish())

const original = window.matchMedia
beforeEach(() => {
  animations = []
  Element.prototype.animate = fakeAnimate as unknown as Element['animate']
  finePointer(true)
})
afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'animate')
  window.matchMedia = original
})

describe('the systems stack in full', () => {
  it('sets the request up paused, and runs and holds it as Enhance says', () => {
    const handle = start(drawing(), { mode: 'full' })
    const travel = animations.filter((animation) => isPacket(animation) || isGlow(animation))

    expect(travel.filter(isPacket)).toHaveLength(1)
    expect(travel.filter(isGlow)).toHaveLength(4)
    expect(travel.every((animation) => animation.playState === 'paused')).toBe(true)

    handle.play()
    expect(travel.every((animation) => animation.playState === 'running')).toBe(true)

    handle.pause()
    expect(travel.every((animation) => animation.playState === 'paused')).toBe(true)
  })

  it('sends the packet down through every plane and back once, and it ends unseen where it began', () => {
    start(drawing(), { mode: 'full' })
    const packet = animations.find(isPacket)!
    const first = packet.keyframes[0]!
    const last = packet.keyframes[packet.keyframes.length - 1]!

    expect(packet.options.iterations ?? 1).toBe(1)
    expect(first.transform).toBe(last.transform)
    expect([first.opacity, last.opacity]).toEqual([0, 0])
    const depths = packet.keyframes.map((frame) => parseFloat(String(frame.transform).replace('translateY(', '')))
    expect(new Set(depths).size).toBeGreaterThanOrEqual(5)
    const deepest = depths.indexOf(Math.max(...depths))
    expect(deepest).toBeGreaterThan(0)
    expect(deepest).toBeLessThan(depths.length - 1)
  })

  it('does not run the request again once it has finished', () => {
    const handle = start(drawing(), { mode: 'full' })
    const packet = animations.find(isPacket)!
    packet.playState = 'finished'

    handle.play()

    expect(packet.playState).toBe('finished')
  })

  it('parts the layers on hover under a fine pointer, and closes them on leave', () => {
    const root = drawing()
    start(root, { mode: 'full' })
    finishTravel()

    hover(root, 'pointerenter')
    const planes = animations.filter(isPlane)
    expect(planes).toHaveLength(4)
    expect(planes.every(moves)).toBe(true)
    expect(planes.every((animation) => animation.playState === 'running' && animation.playbackRate === 1)).toBe(true)

    hover(root, 'pointerleave')
    expect(planes.every((animation) => animation.playState === 'running' && animation.playbackRate === -1)).toBe(true)
  })

  it('holds the parting while the request travels, and parts once it has gone', () => {
    const root = drawing()
    start(root, { mode: 'full' }).play()

    hover(root, 'pointerenter')
    const planes = animations.filter(isPlane)
    expect(planes.every((animation) => animation.playState === 'paused')).toBe(true)

    finishTravel()
    expect(planes.every((animation) => animation.playState === 'running' && animation.playbackRate === 1)).toBe(true)
  })

  it('stays closed when the pointer left before the request had gone', () => {
    const root = drawing()
    start(root, { mode: 'full' }).play()

    hover(root, 'pointerenter')
    hover(root, 'pointerleave')
    finishTravel()

    expect(animations.filter(isPlane).every((animation) => animation.playState === 'paused')).toBe(true)
  })

  it('leaves the layers alone on a touch screen', () => {
    finePointer(false)
    const root = drawing()
    start(root, { mode: 'full' })

    hover(root, 'pointerenter')

    expect(animations.filter(isPlane).filter((animation) => animation.playState === 'running')).toEqual([])
  })
})

describe('the systems stack, gentle', () => {
  it('moves nothing: no request travels, and hover only lifts the outlines', () => {
    const root = drawing()
    const handle = start(root, { mode: 'gentle' })
    handle.play()

    hover(root, 'pointerenter')

    expect(animations.some(moves)).toBe(false)
    const lifted = animations.filter(isGlow)
    expect(lifted).toHaveLength(4)
    expect(lifted.every((animation) => animation.playState === 'running')).toBe(true)
  })
})

describe('stopping', () => {
  it('cancels every animation and stops listening', () => {
    const root = drawing()
    const handle = start(root, { mode: 'full' })
    hover(root, 'pointerenter')

    handle.stop()
    const count = animations.length
    hover(root, 'pointerleave')
    hover(root, 'pointerenter')

    expect(animations.every((animation) => animation.playState === 'idle')).toBe(true)
    expect(animations).toHaveLength(count)
  })

  it('leaves the drawing as it is where the browser has no Web Animations', () => {
    Reflect.deleteProperty(Element.prototype, 'animate')
    const root = drawing()
    const before = root.innerHTML

    const handle = start(root, { mode: 'full' })
    handle.play()
    hover(root, 'pointerenter')
    handle.stop()

    expect(root.innerHTML).toBe(before)
  })
})

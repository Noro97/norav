import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { motion } from '@norav/design-tokens'
import { Arrive } from '../demo/Arrive'

interface FakeAnimation {
  element: Element
  keyframes: Keyframe[] | PropertyIndexedKeyframes
  options: KeyframeAnimationOptions
  onfinish: (() => void) | null
  cancel: () => void
}

let animations: FakeAnimation[]
const jsdomAnimate = Element.prototype.animate

function reducedMotion(on: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: on && query === '(prefers-reduced-motion: reduce)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

/** The stage as the frame draws it: the blueprint first, then the demo in the same cell. */
function stage(onArrive: () => void, ready?: boolean) {
  const draw = (isReady?: boolean) => (
    <div className="grid">
      <div data-testid="blueprint" />
      <Arrive onArrive={onArrive} ready={isReady}>
        <button type="button">Start</button>
      </Arrive>
    </div>
  )
  const view = render(draw(ready))
  return { ...view, becomeReady: () => view.rerender(draw(true)) }
}

beforeEach(() => {
  animations = []
  reducedMotion(false)
  Element.prototype.animate = function (this: Element, keyframes, options) {
    const animation: FakeAnimation = {
      element: this,
      keyframes: keyframes as Keyframe[],
      options: options as KeyframeAnimationOptions,
      onfinish: null,
      cancel: vi.fn(),
    }
    animations.push(animation)
    return animation as unknown as Animation
  }
})

afterEach(() => {
  Element.prototype.animate = jsdomAnimate
})

describe('a demo arriving over its blueprint', () => {
  it('fades in as the blueprint fades out, over base on the arrive curve, then says it has arrived', () => {
    const onArrive = vi.fn()
    stage(onArrive)
    const demo = screen.getByRole('button').parentElement!

    expect(animations.map((each) => [each.element, each.keyframes])).toEqual([
      [demo, { opacity: [0, 1] }],
      [screen.getByTestId('blueprint'), { opacity: [1, 0] }],
    ])
    for (const each of animations) {
      expect(each.options).toMatchObject({ duration: motion.duration.base, easing: motion.easing.arrive })
    }
    expect(onArrive).not.toHaveBeenCalled()

    act(() => animations[1]!.onfinish?.())
    expect(onArrive).toHaveBeenCalledWith(true)
  })

  it('leaves no opacity behind on the demo once its fade is done', () => {
    stage(vi.fn())
    expect(animations[0]!.options.fill).toBeUndefined()
  })

  it('stops both fades if it leaves before they finish', () => {
    const view = stage(vi.fn())
    view.unmount()
    for (const each of animations) expect(each.cancel).toHaveBeenCalled()
  })

  it('in the gentle form, appears at once, without the fade', () => {
    reducedMotion(true)
    const onArrive = vi.fn()
    stage(onArrive)
    expect(animations).toEqual([])
    expect(onArrive).toHaveBeenCalledWith(true)
  })

  it('appears at once in a browser without Web Animations', () => {
    Element.prototype.animate = undefined as unknown as typeof Element.prototype.animate
    const onArrive = vi.fn()
    stage(onArrive)
    expect(onArrive).toHaveBeenCalledWith(true)
  })

  it('appears at once when there is no blueprint left to fade', () => {
    const onArrive = vi.fn()
    render(
      <Arrive onArrive={onArrive}>
        <button type="button">Start</button>
      </Arrive>,
    )
    expect(animations).toEqual([])
    expect(onArrive).toHaveBeenCalledWith(true)
  })

  it('waits unseen over the blueprint until the demo says it is ready, then fades in', () => {
    const onArrive = vi.fn()
    const view = stage(onArrive, false)
    const demo = screen.getByRole('button', { hidden: true }).parentElement!
    expect(demo.style.visibility).toBe('hidden')
    expect(animations).toEqual([])
    expect(onArrive).not.toHaveBeenCalled()

    view.becomeReady()
    expect(demo.style.visibility).toBe('')
    expect(animations.map((each) => each.element)).toEqual([demo, screen.getByTestId('blueprint')])
  })

  it('in the gentle form, waits until the demo is ready, then appears at once', () => {
    reducedMotion(true)
    const onArrive = vi.fn()
    const view = stage(onArrive, false)
    expect(onArrive).not.toHaveBeenCalled()
    view.becomeReady()
    expect(onArrive).toHaveBeenCalledWith(true)
  })

  it('shares the blueprint\'s cell', () => {
    stage(vi.fn())
    expect(screen.getByRole('button').parentElement!.style.gridArea).toBe('1 / 1')
  })
})

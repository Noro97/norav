import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { last } from '../kit/layout'
import { start } from '../schematic/motion'
import { Schematic } from '../schematic/Schematic'

/*
 * jsdom has no Web Animations, so `animate` is a recorder: each call returns
 * an animation that keeps its play state and can be finished by the test.
 */
interface FakeAnimation {
  target: Element
  keyframes: Keyframe[]
  playState: AnimationPlayState
  play(): void
  pause(): void
  cancel(): void
  addEventListener(type: string, listener: () => void): void
  finish(): void
}

let animations: FakeAnimation[]

function fakeAnimate(this: Element, keyframes: Keyframe[]) {
  const finished: (() => void)[] = []
  const animation: FakeAnimation = {
    target: this,
    keyframes,
    playState: 'running',
    play() {
      this.playState = 'running'
    },
    pause() {
      this.playState = 'paused'
    },
    cancel() {
      this.playState = 'idle'
    },
    addEventListener(type, listener) {
      if (type === 'finish') finished.push(listener)
    },
    finish() {
      this.playState = 'finished'
      finished.forEach((listener) => listener())
    },
  }
  animations.push(animation)
  return animation
}

function rows() {
  const { container } = render(
    <ul>
      <li data-testid="norav">
        <a href="/work/norav">norav.dev</a>
        <Schematic id="publish-pipeline" />
      </li>
      <li data-testid="proof">
        <a href="/work/proof">Proof App</a>
        <Schematic id="judging-queue" />
      </li>
    </ul>,
  )
  return container as HTMLElement
}

const animatedIn = (row: string, mark: string) =>
  animations.filter((animation) => animation.target.hasAttribute(mark) && screen.getByTestId(row).contains(animation.target))
const packetsIn = (row: string) => animatedIn(row, 'data-packet')
const glowsIn = (row: string) => animatedIn(row, 'data-glow')
const point = (row: string, pointerType = 'mouse') => fireEvent.pointerEnter(screen.getByTestId(row), { pointerType })

describe('the schematic motion', () => {
  beforeEach(() => {
    animations = []
    Element.prototype.animate = fakeAnimate as unknown as Element['animate']
  })
  afterEach(() => {
    delete (Element.prototype as Partial<Element>).animate
  })

  it('runs the packet through a row once when a mouse points at it, and lights each step it lands on', () => {
    start(rows(), { mode: 'full' })
    point('norav')
    expect(packetsIn('norav')).toHaveLength(1)
    expect(packetsIn('norav')[0]!.keyframes.some((frame) => 'transform' in frame)).toBe(true)
    expect(glowsIn('norav').length).toBeGreaterThan(0)
    expect(packetsIn('proof')).toHaveLength(0)
  })

  it('runs it when keyboard focus reaches the row', () => {
    start(rows(), { mode: 'full' })
    fireEvent.focusIn(screen.getByRole('link', { name: 'Proof App' }))
    expect(packetsIn('proof')).toHaveLength(1)
  })

  it('lets a run finish before another starts, then runs again on the next visit', () => {
    start(rows(), { mode: 'full' })
    point('norav')
    point('norav')
    expect(packetsIn('norav')).toHaveLength(1)

    packetsIn('norav')[0]!.finish()
    point('norav')
    expect(packetsIn('norav')).toHaveLength(2)
  })

  it('ends where it started: nothing it animates stays lit or shown', () => {
    start(rows(), { mode: 'full' })
    point('norav')
    for (const animation of [...packetsIn('norav'), ...glowsIn('norav')]) {
      expect(last(animation.keyframes)).toMatchObject({ opacity: 0 })
    }
  })

  it('runs only the drawing the page shows, when a row holds one for each width', () => {
    const { container } = render(
      <ul>
        <li data-testid="proof">
          <a href="/work/proof">Proof App</a>
          <Schematic id="judging-queue" />
          <Schematic id="judging-queue" />
        </li>
      </ul>,
    )
    const [shown, hidden] = container.querySelectorAll('svg')
    Object.assign(hidden!, { checkVisibility: () => false })
    start(container as HTMLElement, { mode: 'full' })
    point('proof')
    expect(packetsIn('proof').map((animation) => animation.target.closest('svg'))).toEqual([shown])
  })

  it('leaves a tap alone, since a touch screen sends a hover with it', () => {
    start(rows(), { mode: 'full' })
    point('norav', 'touch')
    expect(animations).toHaveLength(0)
  })

  it('moves nothing for a reader who asked for less motion', () => {
    start(rows(), { mode: 'gentle' })
    point('norav')
    fireEvent.focusIn(screen.getByRole('link', { name: 'Proof App' }))
    expect(animations).toHaveLength(0)
  })

  it('holds a run off screen, resumes it, and when stopped cancels it and stops listening', () => {
    const handle = start(rows(), { mode: 'full' })
    point('norav')
    handle.pause()
    expect(packetsIn('norav')[0]!.playState).toBe('paused')
    handle.play()
    expect(packetsIn('norav')[0]!.playState).toBe('running')

    handle.stop()
    expect(animations.every((animation) => animation.playState === 'idle')).toBe(true)
    point('proof')
    expect(packetsIn('proof')).toHaveLength(0)
  })

  it('does nothing in a browser without Web Animations', () => {
    delete (Element.prototype as Partial<Element>).animate
    const handle = start(rows(), { mode: 'full' })
    point('norav')
    expect(animations).toHaveLength(0)
    expect(() => handle.stop()).not.toThrow()
  })
})

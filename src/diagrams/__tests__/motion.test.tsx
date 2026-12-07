import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { motion } from '@norav/design-tokens'
import { Diagram } from '../kit/Diagram'
import { last, layout, ways, type LayoutName } from '../kit/layout'
import { start } from '../kit/motion'
import { DIAGRAMS } from '../registry'

/*
 * jsdom has no Web Animations, so `animate` is a recorder, as in the hero's
 * motion test: each call returns an animation that keeps its play state, and
 * the tests read what was animated and how it ends.
 */
interface FakeAnimation {
  target: Element
  keyframes: Keyframe[]
  options: KeyframeAnimationOptions
  playState: AnimationPlayState
  play(): void
  pause(): void
  cancel(): void
  addEventListener(type: string, listener: () => void, options?: AddEventListenerOptions): void
  /** What the browser does when an animation reaches its end. */
  finish(): void
}

let animations: FakeAnimation[]

function fakeAnimate(this: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
  const finished: (() => void)[] = []
  const animation: FakeAnimation = {
    target: this,
    keyframes,
    options,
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

const { spec, labels } = DIAGRAMS['publish-pipeline']
const EN = labels.en
const never = () => new Promise<never>(() => {})

function drawing() {
  const { container } = render(<Diagram spec={spec} labels={EN} caption="How a publish reaches the page" load={never} />)
  return container as HTMLElement
}

const live = (root: HTMLElement) => root.querySelector('[data-live]')!
const moves = (animation: FakeAnimation) => animation.keyframes.some((frame) => 'transform' in frame)
const running = () => animations.filter((animation) => animation.playState !== 'idle')
const packetRun = () => running().find((animation) => animation.target.hasAttribute('data-packet'))
const endOpacity = (animation: FakeAnimation) => animation.keyframes[animation.keyframes.length - 1]!.opacity
/** The glow of a part in the drawing the reader sees, as the latest animation of it leaves it. */
function glowAtEnd(root: HTMLElement, part: string) {
  const glow = root.querySelector(`svg[data-layout="narrow"] [data-part="${part}"] [data-glow]`)
  const latest = running().filter((animation) => animation.target === glow).pop()
  return latest ? endOpacity(latest) : 0
}
/** Every part lit once the latest animations have ended, in the drawing the reader sees. */
function litAtEnd(root: HTMLElement) {
  return [...root.querySelectorAll('svg[data-layout="narrow"] [data-part]')]
    .map((part) => part.getAttribute('data-part')!)
    .filter((part) => glowAtEnd(root, part) === 1)
}

beforeAll(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})

beforeEach(() => {
  animations = []
  Element.prototype.animate = fakeAnimate as unknown as Element['animate']
})

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'animate')
})

/** jsdom applies no stylesheet, so one layout is hidden by hand, as the stylesheet does by width. */
function showing(layout: LayoutName, root: HTMLElement) {
  const other = layout === 'wide' ? 'narrow' : 'wide'
  root.querySelector<SVGElement>(`svg[data-layout="${other}"]`)!.style.display = 'none'
  return root
}
const narrow = (root: HTMLElement) => showing('narrow', root)

/** Where each leg of a run ends, in order: the packet must pass every one. */
function legEnds(id: string, name: LayoutName) {
  const { stops } = spec.scenarios.find((scenario) => scenario.id === id)!
  const paths = ways(spec, layout(spec, name))
  return stops.slice(1).map((stop, index) => last(paths[`${stops[index]}>${stop}`]!)!)
}
const packets = () => animations.filter((animation) => animation.target.hasAttribute('data-packet'))

describe('the diagram in full', () => {
  it('marks the diagram ready and waits for a press', () => {
    const root = drawing()
    start(root, { mode: 'full' }).play()
    expect(root.querySelector('[data-diagram]')).toHaveAttribute('data-ready')
    expect(animations).toEqual([])
  })

  it('sends the packet through every stop of a run, in the layout the reader sees, and says what it showed', () => {
    const root = narrow(drawing())
    start(root, { mode: 'full' }).play()

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))

    const packet = packetRun()!
    expect(packet.target.closest('svg')).toHaveAttribute('data-layout', 'narrow')
    const positions = packet.keyframes.map((frame) => frame.transform)
    let reached = 0
    for (const end of legEnds('publish', 'narrow')) {
      const found = positions.indexOf(`translate(${end.x}px, ${end.y}px)`, reached)
      expect(found).toBeGreaterThanOrEqual(reached)
      reached = found + 1
    }
    expect([packet.keyframes[0]!.opacity, endOpacity(packet)]).toEqual([0, 0])
    expect(live(root)).toBeEmptyDOMElement()

    packet.finish()
    expect(live(root)).toHaveTextContent(EN.outcomes.publish!)
    expect(litAtEnd(root)).toEqual(['swap'])
  })

  it('runs in the wide layout when the stylesheet shows that one', () => {
    const root = showing('wide', drawing())
    start(root, { mode: 'full' }).play()

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))

    expect(packetRun()!.target.closest('svg')).toHaveAttribute('data-layout', 'wide')
  })

  it('empties what it said as the next run starts, so the same outcome is said again at its end', () => {
    const root = narrow(drawing())
    start(root, { mode: 'full' }).play()
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    packetRun()!.finish()

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    expect(live(root)).toBeEmptyDOMElement()
    packetRun()!.finish()
    expect(live(root)).toHaveTextContent(EN.outcomes.publish!)
  })

  it('stops an invalid block at Validate, crossed out', () => {
    const root = narrow(drawing())
    start(root, { mode: 'full' }).play()

    fireEvent.click(screen.getByRole('button', { name: 'Invalid block' }))

    const mark = root.querySelector('svg[data-layout="narrow"] [data-mark="invalid"]')
    expect(endOpacity(running().find((animation) => animation.target === mark)!)).toBe(1)
    expect(litAtEnd(root)).toEqual(['validate'])
  })

  it('cuts the CMS, loses the request at its edge, and the page still paints', () => {
    const root = narrow(drawing())
    start(root, { mode: 'full' }).play()

    fireEvent.click(screen.getByRole('button', { name: 'CMS down' }))

    const cut = root.querySelector('svg[data-layout="narrow"] [data-cut="cms"]')
    expect(endOpacity(running().find((animation) => animation.target === cut)!)).toBeGreaterThan(0)
    const mark = root.querySelector('svg[data-layout="narrow"] [data-mark="cms-down"]')
    expect(endOpacity(running().find((animation) => animation.target === mark)!)).toBe(1)
    expect(litAtEnd(root)).toEqual(['first-paint'])
  })

  it('starts a run again from its beginning when another button is pressed', () => {
    const root = narrow(drawing())
    start(root, { mode: 'full' }).play()

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    const first = packetRun()!
    fireEvent.click(screen.getByRole('button', { name: 'Invalid block' }))

    expect(first.playState).toBe('idle')
    expect(packetRun()).not.toBe(first)
  })

  it('does what a click does when a button is pressed from the keyboard', async () => {
    const user = userEvent.setup()
    const root = narrow(drawing())
    start(root, { mode: 'full' }).play()

    screen.getByRole('button', { name: 'Publish' }).focus()
    await user.keyboard('{Enter}')

    expect(packetRun()).toBeDefined()
  })

  it('holds a run off screen and goes on with it on screen', () => {
    const root = narrow(drawing())
    const handle = start(root, { mode: 'full' })
    handle.play()
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))

    handle.pause()
    expect(running().every((animation) => animation.playState === 'paused')).toBe(true)
    handle.play()
    expect(running().every((animation) => animation.playState === 'running')).toBe(true)
  })

  it('plays a press made before it arrived, once it is on screen, and only once', () => {
    const root = narrow(drawing())
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    expect(live(root)).toHaveTextContent(EN.outcomes.publish!)

    const handle = start(root, { mode: 'full' })
    expect(root.querySelector('[data-diagram]')).not.toHaveAttribute('data-pending')
    expect(animations).toEqual([])

    handle.play()
    const packet = packetRun()!
    handle.pause()
    handle.play()
    expect(packets()).toHaveLength(1)
    expect(packet.playState).toBe('running')
  })

  it('drops a press made before it arrived once a later press has run', () => {
    const root = narrow(drawing())
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    const handle = start(root, { mode: 'full' })

    fireEvent.click(screen.getByRole('button', { name: 'Invalid block' }))
    handle.play()

    expect(packets()).toHaveLength(1)
    expect(litAtEnd(root)).toEqual(['validate'])
  })

  it('hands back a press it has not played when stopped, and plays it once started again', () => {
    const root = narrow(drawing())
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    start(root, { mode: 'full' }).stop()
    expect(root.querySelector('[data-diagram]')).toHaveAttribute('data-pending', 'publish')

    start(root, { mode: 'full' }).play()
    expect(packets()).toHaveLength(1)
    expect(root.querySelector('[data-diagram]')).not.toHaveAttribute('data-pending')
  })

  it('makes one run of a press when started, stopped and started again, as Enhance does', () => {
    const root = narrow(drawing())
    start(root, { mode: 'full' }).stop()
    start(root, { mode: 'full' }).play()

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))

    expect(packets()).toHaveLength(1)
  })

  it('hands back the drawing as the server rendered it when stopped', () => {
    const root = narrow(drawing())
    const handle = start(root, { mode: 'full' })
    handle.play()
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    packetRun()!.finish()

    handle.stop()

    expect(running()).toEqual([])
    expect(root.querySelector('[data-diagram]')).not.toHaveAttribute('data-ready')
    expect(live(root)).toBeEmptyDOMElement()
    fireEvent.click(screen.getByRole('button', { name: 'Invalid block' }))
    expect(running()).toEqual([])
  })
})

describe('the diagram, gentle', () => {
  it('moves nothing: each press lights the next step and says it, and the last says what the run showed', () => {
    const root = narrow(drawing())
    start(root, { mode: 'gentle' }).play()

    fireEvent.click(screen.getByRole('button', { name: 'Invalid block' }))
    expect(litAtEnd(root)).toEqual(['edit'])
    expect(live(root)).toHaveTextContent(EN.nodes.edit!)

    fireEvent.click(screen.getByRole('button', { name: 'Invalid block' }))
    expect(litAtEnd(root)).toEqual(['validate'])
    expect(live(root)).toHaveTextContent(`${EN.nodes.validate}. ${EN.outcomes.invalid}`)

    expect(animations.some(moves)).toBe(false)
    expect(animations.every((animation) => Number(animation.options.duration) <= motion.duration.quick)).toBe(true)
  })

  it('takes a press made before it arrived as the first step, without saying it again', () => {
    const root = narrow(drawing())
    fireEvent.click(screen.getByRole('button', { name: 'Invalid block' }))

    start(root, { mode: 'gentle' }).play()

    expect(litAtEnd(root)).toEqual(['edit'])
    expect(live(root)).toHaveTextContent(EN.outcomes.invalid!)
  })

  it('starts over after the last step, and from the first step of another run', () => {
    const root = narrow(drawing())
    start(root, { mode: 'gentle' }).play()

    for (let press = 0; press < 3; press++) fireEvent.click(screen.getByRole('button', { name: 'Invalid block' }))
    expect(litAtEnd(root)).toEqual(['edit'])

    fireEvent.click(screen.getByRole('button', { name: 'CMS down' }))
    expect(litAtEnd(root)).toEqual(['bake'])
    const cut = root.querySelector('svg[data-layout="narrow"] [data-cut="cms"]')
    expect(endOpacity(running().filter((animation) => animation.target === cut).pop()!)).toBeGreaterThan(0)
  })
})

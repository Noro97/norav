import { StrictMode } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { canRunHeavy } from '../canRunHeavy'
import { Enhance } from '../Enhance'
import type { MotionModule } from '../types'

/*
 * The browser, under the test's control. Where the element sits relative to
 * the viewport, whether the page has finished loading, whether the tab is
 * showing, and when the main thread goes idle are all set by the test, and
 * every observer reports the current position as soon as it starts watching,
 * the way a real IntersectionObserver does.
 */
type Position = 'far' | 'near' | 'on screen'
let position: Position
let readyState: DocumentReadyState
let visibility: DocumentVisibilityState
let idleQueue: Array<() => void>
const observers = new Set<FakeIntersectionObserver>()

class FakeIntersectionObserver {
  private readonly targets = new Set<Element>()
  constructor(
    private readonly callback: IntersectionObserverCallback,
    private readonly options: IntersectionObserverInit = {},
  ) {}

  /** A positive root margin grows the viewport, so an element that is only near counts as in view. */
  private get inView(): boolean {
    return position === 'on screen' || (position === 'near' && /[1-9]/.test(this.options.rootMargin ?? ''))
  }

  observe(target: Element) {
    this.targets.add(target)
    observers.add(this)
    queueMicrotask(() => this.report())
  }

  unobserve(target: Element) {
    this.targets.delete(target)
  }

  disconnect() {
    this.targets.clear()
    observers.delete(this)
  }

  report() {
    if (!observers.has(this) || this.targets.size === 0) return
    const entries = [...this.targets].map((target) => ({ target, isIntersecting: this.inView }) as IntersectionObserverEntry)
    this.callback(entries, this as unknown as IntersectionObserver)
  }
}

function reducedMotion(on: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: on && query === '(prefers-reduced-motion: reduce)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

/** Lets promises, microtasks and the effects they trigger run to the end. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))

async function scrollTo(next: Position) {
  position = next
  observers.forEach((observer) => observer.report())
  await settle()
}

async function finishLoading() {
  readyState = 'complete'
  window.dispatchEvent(new Event('load'))
  await settle()
}

async function goIdle() {
  const queue = idleQueue
  idleQueue = []
  queue.forEach((run) => run())
  await settle()
}

async function switchTab(next: DocumentVisibilityState) {
  visibility = next
  document.dispatchEvent(new Event('visibilitychange'))
  await settle()
}

function fakeMotion() {
  const handle = { pause: vi.fn(), play: vi.fn(), stop: vi.fn() }
  const start = vi.fn<MotionModule['start']>(() => handle)
  const load = vi.fn(async (): Promise<MotionModule> => ({ start }))
  return { handle, start, load }
}

const drawing = <svg aria-hidden="true" data-testid="drawing" />

beforeEach(() => {
  position = 'far'
  readyState = 'complete'
  visibility = 'visible'
  idleQueue = []
  observers.clear()
  window.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver
  window.requestIdleCallback = (run) => idleQueue.push(() => run({ didTimeout: false, timeRemaining: () => 50 }))
  window.cancelIdleCallback = () => {}
  Object.defineProperty(document, 'readyState', { configurable: true, get: () => readyState })
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })
  reducedMotion(false)
})

const original = { matchMedia: window.matchMedia, IntersectionObserver: window.IntersectionObserver }
afterEach(() => {
  // Unmount first, while the stubbed browser the effects clean up against is still there.
  cleanup()
  window.matchMedia = original.matchMedia
  window.IntersectionObserver = original.IntersectionObserver
  Reflect.deleteProperty(window, 'requestIdleCallback')
  Reflect.deleteProperty(window, 'cancelIdleCallback')
  Reflect.deleteProperty(document, 'readyState')
  Reflect.deleteProperty(document, 'visibilityState')
  vi.restoreAllMocks()
})

describe('Enhance', () => {
  // The server never knows the reader's settings, so the client's first render
  // has to produce the same markup whichever way they are set.
  it.each([false, true])('hydrates the server markup without a mismatch (reduced motion: %s)', async (reduced) => {
    const { load } = fakeMotion()
    const page = (
      <StrictMode>
        <Enhance load={load} className="box">
          {drawing}
        </Enhance>
      </StrictMode>
    )
    const html = renderToString(page)
    expect(html).toContain('data-testid="drawing"')

    reducedMotion(reduced)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const recoverable: unknown[] = []
    const consoleError = vi.spyOn(console, 'error')

    await act(async () => {
      hydrateRoot(container, page, { onRecoverableError: (error) => recoverable.push(error) })
    })

    expect(recoverable).toEqual([])
    expect(consoleError).not.toHaveBeenCalled()
    expect(container.innerHTML).toBe(html)
    container.remove()
  })

  it('loads nothing before the page has loaded', async () => {
    readyState = 'loading'
    const { load } = fakeMotion()
    render(<Enhance load={load}>{drawing}</Enhance>)

    await scrollTo('on screen')
    await goIdle()
    expect(load).not.toHaveBeenCalled()

    await finishLoading()
    await goIdle()
    expect(load).toHaveBeenCalledOnce()
  })

  it('loads nothing while the element is far off screen, and loads once it comes near', async () => {
    const { load } = fakeMotion()
    render(<Enhance load={load}>{drawing}</Enhance>)

    await settle()
    await goIdle()
    expect(load).not.toHaveBeenCalled()

    await scrollTo('near')
    await goIdle()
    expect(load).toHaveBeenCalledOnce()
  })

  it('waits for the main thread to go idle before loading', async () => {
    const { load } = fakeMotion()
    render(<Enhance load={load}>{drawing}</Enhance>)

    await scrollTo('on screen')
    expect(load).not.toHaveBeenCalled()

    await goIdle()
    expect(load).toHaveBeenCalledOnce()
  })

  it('loads once under StrictMode, which runs every effect twice', async () => {
    const { load, start } = fakeMotion()
    render(
      <StrictMode>
        <Enhance load={load}>{drawing}</Enhance>
      </StrictMode>,
    )

    await scrollTo('on screen')
    await goIdle()

    expect(load).toHaveBeenCalledOnce()
    expect(start).toHaveBeenCalledOnce()
  })

  it('starts the module on the wrapper in full mode', async () => {
    const { load, start } = fakeMotion()
    render(<Enhance load={load}>{drawing}</Enhance>)

    await scrollTo('on screen')
    await goIdle()

    expect(start).toHaveBeenCalledWith(screen.getByTestId('drawing').parentElement, { mode: 'full' })
  })

  it('hands the module the gentle mode under reduced motion', async () => {
    reducedMotion(true)
    const { load, start } = fakeMotion()
    render(<Enhance load={load}>{drawing}</Enhance>)

    await scrollTo('on screen')
    await goIdle()

    expect(start).toHaveBeenCalledOnce()
    expect(start.mock.calls[0]?.[1]).toEqual({ mode: 'gentle' })
  })

  // Hydration renders with the server's `full`, and the reader's setting
  // arrives in a second render that restarts the effect. The first run has to
  // be gone before anything starts.
  it('starts a reduced-motion reader gentle only, when it hydrates a page already loaded and on screen', async () => {
    const { load, start } = fakeMotion()
    const page = <Enhance load={load}>{drawing}</Enhance>
    const container = document.createElement('div')
    container.innerHTML = renderToString(page)
    document.body.append(container)
    position = 'on screen'
    reducedMotion(true)

    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, page)
    })
    await settle()
    await goIdle()

    expect(load).toHaveBeenCalledOnce()
    expect(start).toHaveBeenCalledOnce()
    expect(start.mock.calls[0]?.[1]).toEqual({ mode: 'gentle' })
    act(() => root?.unmount())
    container.remove()
  })

  it('plays once in view, pauses off screen and in a hidden tab, and plays again when back', async () => {
    const { load, handle } = fakeMotion()
    render(<Enhance load={load}>{drawing}</Enhance>)
    await scrollTo('on screen')
    await goIdle()
    expect(handle.play).toHaveBeenCalled()

    handle.pause.mockClear()
    await scrollTo('near')
    expect(handle.pause).toHaveBeenCalled()

    handle.play.mockClear()
    await scrollTo('on screen')
    expect(handle.play).toHaveBeenCalled()

    handle.pause.mockClear()
    await switchTab('hidden')
    expect(handle.pause).toHaveBeenCalled()

    handle.play.mockClear()
    await switchTab('visible')
    expect(handle.play).toHaveBeenCalled()
  })

  it('does not play when the module arrives while the element is just off screen', async () => {
    const { load, handle } = fakeMotion()
    render(<Enhance load={load}>{drawing}</Enhance>)

    await scrollTo('near')
    await goIdle()

    expect(handle.play).not.toHaveBeenCalled()
  })

  it('does not play in a tab opened in the background', async () => {
    visibility = 'hidden'
    const { load, handle } = fakeMotion()
    render(<Enhance load={load}>{drawing}</Enhance>)

    await scrollTo('on screen')
    await goIdle()
    expect(handle.play).not.toHaveBeenCalled()

    await switchTab('visible')
    expect(handle.play).toHaveBeenCalled()
  })

  it('stops the motion on unmount', async () => {
    const { load, handle } = fakeMotion()
    const { unmount } = render(<Enhance load={load}>{drawing}</Enhance>)
    await scrollTo('on screen')
    await goIdle()

    unmount()

    expect(handle.stop).toHaveBeenCalledOnce()
  })

  it('never starts the motion when it unmounts before the module arrives', async () => {
    const { load, start } = fakeMotion()
    const { unmount } = render(<Enhance load={load}>{drawing}</Enhance>)
    await scrollTo('on screen')

    unmount()
    await goIdle()

    expect(start).not.toHaveBeenCalled()
  })

  it('keeps the static drawing when the chunk fails to load', async () => {
    const load = vi.fn(() => Promise.reject(new Error('chunk gone after a deploy')))
    render(<Enhance load={load}>{drawing}</Enhance>)

    await scrollTo('on screen')
    await goIdle()

    expect(load).toHaveBeenCalledOnce()
    expect(screen.getByTestId('drawing')).toBeInTheDocument()
  })

  // jsdom has no WebGL2, so canRunHeavy says no, as it would on a weak phone.
  it('never loads the module when its `when` gate says no', async () => {
    const { load } = fakeMotion()
    render(
      <Enhance load={load} when={canRunHeavy}>
        {drawing}
      </Enhance>,
    )

    await scrollTo('on screen')
    await goIdle()

    expect(load).not.toHaveBeenCalled()
    expect(screen.getByTestId('drawing')).toBeInTheDocument()
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pageDrawn, READY_WAIT_MS, transitionTo } from '../page-transition'

/**
 * A stand-in for the browser's view transitions: it runs the update the way
 * Chrome does, after the old state is captured, and records what was named
 * when each state was captured.
 */
function fakeViewTransitions() {
  const captures: { old: string[]; new: string[] }[] = []
  const named = () => [...document.querySelectorAll('[data-page-title]')].map((element) => element.id)
  const start = vi.fn((update: () => Promise<void>) => {
    const capture = { old: named(), new: [] as string[] }
    captures.push(capture)
    const updateCallbackDone = Promise.resolve().then(update)
    const finished = updateCallbackDone.then(() => {
      capture.new = named()
    })
    return { ready: updateCallbackDone, updateCallbackDone, finished, skipTransition: vi.fn() }
  })
  Object.defineProperty(document, 'startViewTransition', { value: start, configurable: true })
  return { start, captures }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

function page(html: string) {
  document.body.innerHTML = html
}

function reducedMotion(on: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: on && query.includes('reduce') }))
}

describe('transitionTo', () => {
  beforeEach(() => {
    reducedMotion(false)
    page('<main><h3 id="row"><a href="/work/proof">Proof App</a></h3></main>')
  })
  afterEach(() => {
    Reflect.deleteProperty(document, 'startViewTransition')
    vi.unstubAllGlobals()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('navigates at once, as today, where the browser has no view transitions', () => {
    const go = vi.fn()
    transitionTo({ go, ready: new Promise(() => {}), title: document.getElementById('row') })
    expect(go).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-page-title]')).toBeNull()
  })

  it("moves the row's title into the next page's H1, and names neither once it's over", async () => {
    const { start, captures } = fakeViewTransitions()
    const go = vi.fn(() => {
      page('<main><h1 id="heading">Proof App</h1></main>')
      pageDrawn()
    })
    transitionTo({ go, ready: Promise.resolve(), title: document.getElementById('row') })
    await settle()
    expect(start).toHaveBeenCalledTimes(1)
    expect(go).toHaveBeenCalledTimes(1)
    expect(captures[0]).toEqual({ old: ['row'], new: ['heading'] })
    await settle()
    expect(document.querySelector('[data-page-title]')).toBeNull()
  })

  it('only crossfades under reduced motion: nothing travels', async () => {
    reducedMotion(true)
    const { start, captures } = fakeViewTransitions()
    const go = vi.fn(() => {
      page('<main><h1 id="heading">Proof App</h1></main>')
      pageDrawn()
    })
    transitionTo({ go, ready: Promise.resolve(), title: document.getElementById('row') })
    await settle()
    expect(start).toHaveBeenCalledTimes(1)
    expect(captures[0]).toEqual({ old: [], new: [] })
  })

  it('crossfades without a title when the link is not one', async () => {
    const { captures } = fakeViewTransitions()
    transitionTo({
      go: () => {
        page('<main><h1 id="heading">About</h1></main>')
        pageDrawn()
      },
      ready: Promise.resolve(),
      title: null,
    })
    await settle()
    await settle()
    expect(captures[0]).toEqual({ old: [], new: [] })
  })

  it('waits for the next page to be drawn before the new state is captured', async () => {
    const { captures } = fakeViewTransitions()
    let draw = () => {}
    transitionTo({
      go: () => {
        draw = () => {
          page('<main><h1 id="heading">Proof App</h1></main>')
          pageDrawn()
        }
      },
      ready: Promise.resolve(),
      title: document.getElementById('row'),
    })
    await settle()
    expect(captures[0]?.new).toEqual([])
    draw()
    await settle()
    expect(captures[0]?.new).toEqual(['heading'])
  })

  it("goes without a transition when the next page's sections are slow, rather than freeze the page", async () => {
    vi.useFakeTimers()
    const { start } = fakeViewTransitions()
    const go = vi.fn()
    transitionTo({ go, ready: new Promise(() => {}), title: document.getElementById('row') })
    expect(go).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(READY_WAIT_MS)
    expect(go).toHaveBeenCalledTimes(1)
    expect(start).not.toHaveBeenCalled()
    expect(document.querySelector('[data-page-title]')).toBeNull()
  })

  it('goes nowhere when the reader moved on while the next page loaded', async () => {
    const { start } = fakeViewTransitions()
    const go = vi.fn()
    let loaded = () => {}
    transitionTo({ go, ready: new Promise<void>((resolve) => (loaded = resolve)), title: null })
    window.history.pushState(null, '', '/somewhere-else')
    loaded()
    await settle()
    expect(go).not.toHaveBeenCalled()
    expect(start).not.toHaveBeenCalled()
    window.history.replaceState(null, '', '/')
  })

  it('clears only the names it set, so a newer transition keeps its own', async () => {
    fakeViewTransitions()
    transitionTo({
      go: () => {
        page('<main><h1 id="heading">Proof App</h1></main><h3 id="newer" data-page-title=""></h3>')
        pageDrawn()
      },
      ready: Promise.resolve(),
      title: document.getElementById('row'),
    })
    await settle()
    await settle()
    expect([...document.querySelectorAll('[data-page-title]')].map((element) => element.id)).toEqual(['newer'])
  })

  it('follows only the latest of two quick clicks', async () => {
    const { start } = fakeViewTransitions()
    const first = vi.fn()
    const second = vi.fn(() => pageDrawn())
    let loaded = () => {}
    transitionTo({ go: first, ready: new Promise<void>((resolve) => (loaded = resolve)), title: null })
    transitionTo({ go: second, ready: Promise.resolve(), title: null })
    loaded()
    await settle()
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
    expect(start).toHaveBeenCalledTimes(1)
  })

  it('swallows the rejections of a transition the browser skips, so the console stays empty', async () => {
    const skipped = Promise.reject(new DOMException('Skipped', 'AbortError'))
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: (update: () => Promise<void>) => {
        void update()
        return { ready: skipped, updateCallbackDone: Promise.resolve(), finished: Promise.resolve(), skipTransition() {} }
      },
    })
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    transitionTo({ go: () => pageDrawn(), ready: Promise.resolve(), title: null })
    await settle()
    await settle()
    process.off('unhandledRejection', unhandled)
    expect(unhandled).not.toHaveBeenCalled()
  })
})

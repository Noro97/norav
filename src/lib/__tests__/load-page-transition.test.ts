import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

async function freshLoader() {
  vi.resetModules()
  return import('../load-page-transition')
}

function viewTransitions(supported: boolean) {
  if (supported) {
    Object.defineProperty(document, 'startViewTransition', { value: vi.fn(), configurable: true })
  } else {
    Reflect.deleteProperty(document, 'startViewTransition')
  }
}

describe('loadPageTransition', () => {
  beforeEach(() => viewTransitions(true))
  afterEach(() => viewTransitions(false))

  it('has nothing to offer before it is asked to load', async () => {
    const { loadedPageTransition } = await freshLoader()
    expect(loadedPageTransition()).toBeUndefined()
  })

  it('loads the transition code once, then hands it over', async () => {
    const { loadPageTransition, loadedPageTransition } = await freshLoader()
    const first = loadPageTransition()
    expect(loadPageTransition()).toBe(first)
    await first
    expect(loadedPageTransition()?.transitionTo).toBeTypeOf('function')
    expect(loadedPageTransition()?.pageDrawn).toBeTypeOf('function')
  })

  it("loads nothing in a browser that can't run a view transition", async () => {
    viewTransitions(false)
    const { loadPageTransition, loadedPageTransition } = await freshLoader()
    await loadPageTransition()
    expect(loadedPageTransition()).toBeUndefined()
  })
})

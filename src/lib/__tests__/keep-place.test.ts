import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const WINDOW_HEIGHT = 900
const scrollTo = vi.fn()
/** Takes away what a page listened to, once its test is over. */
const forget: (() => void)[] = []
/** The page's own watch on its height: `grow` is the browser telling it of a change. */
const watch = { grow: () => {}, observe: vi.fn(), disconnect: vi.fn() }

/** A page as the browser has it: sections one under another, then a footer with a switch of its own. A section of no height draws nothing. */
function draw({ path, scrollY = 0, heights, footer = 400, to }: { path: string; scrollY?: number; heights: number[]; footer?: number; to: string }) {
  window.history.replaceState(null, '', path)
  Object.defineProperty(window, 'scrollY', { value: scrollY, configurable: true })
  document.body.innerHTML = `<div id="root">
    <header><a id="menu" href="${to}" hreflang="ru"><b>RU</b></a></header>
    <main>${heights.map((height) => `<div class="contents">${height ? '<section></section>' : ''}</div>`).join('')}</main>
    <footer><a id="foot" href="${to}" hreflang="ru">RU</a></footer>
  </div>`
  let top = -scrollY
  const place = (element: Element, height: number) => {
    const at = top
    element.getBoundingClientRect = () => ({ top: at, height }) as DOMRect
    top += height
  }
  const drawn = heights.filter(Boolean)
  document.querySelectorAll('section').forEach((section, index) => place(section, drawn[index]!))
  const footerTop = top
  place(document.querySelector('footer')!, footer)
  document.querySelector('#foot')!.getBoundingClientRect = () => ({ top: footerTop + footer / 2, height: 28 }) as DOMRect
}

/** Loads the script as a page does, at the end of its body, after a link on the page at `from`. */
async function load(from = '') {
  Object.defineProperty(document, 'referrer', { value: from && new URL(from, window.location.origin).href, configurable: true })
  vi.resetModules()
  await import('../keep-place')
}

/** Clicks a switch without leaving the page, which jsdom can't do. */
function click(selector: string, init: MouseEventInit = {}) {
  const stay = (event: Event) => event.preventDefault()
  window.addEventListener('click', stay, { once: true })
  document.querySelector(selector)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }))
}

describe('keep-place', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', scrollTo)
    vi.stubGlobal('innerHeight', WINDOW_HEIGHT)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = watch.observe
        disconnect = watch.disconnect
        constructor(grow: () => void) {
          watch.grow = grow
        }
      },
    )
    // Each load is a page of its own, and takes its listeners with it.
    for (const target of [document, window] as EventTarget[]) {
      const add = target.addEventListener.bind(target)
      vi.spyOn(target, 'addEventListener').mockImplementation((type, listener, options) => {
        forget.push(() => target.removeEventListener(type, listener))
        add(type, listener, options)
      })
    }
  })
  afterEach(() => {
    for (const undo of forget.splice(0)) undo()
    document.documentElement.removeAttribute('style')
    vi.useRealTimers()
    scrollTo.mockClear()
    watch.observe.mockClear()
    watch.disconnect.mockClear()
    sessionStorage.clear()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    window.history.replaceState(null, '', '/')
  })

  it('lands on the same part of the same section, whatever the sections’ heights', async () => {
    // A third of the way down the window (300 px) is half way down the second section.
    draw({ path: '/about', scrollY: 1200, heights: [1000, 1000, 1000], to: '/ru/about' })
    await load()
    click('#menu b')
    draw({ path: '/ru/about', heights: [1100, 1400, 1000], to: '/about' })
    await load('/about')
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 1100 + 700 - 300, behavior: 'instant' })
  })

  it('keeps the footer’s own switch where it was pressed', async () => {
    draw({ path: '/ru/about', scrollY: 2500, heights: [1000, 1000, 1000], to: '/about' })
    await load()
    click('#foot')
    draw({ path: '/about', heights: [900, 900, 900], to: '/ru/about' })
    await load('/ru/about')
    // Half way down the footer, 700 px down the window.
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 2700 + 200 - 700, behavior: 'instant' })
  })

  it('counts a section that draws in one language only', async () => {
    // Half way down the last section, the third here and the second drawn there.
    draw({ path: '/about', scrollY: 2200, heights: [1000, 1000, 1000], to: '/ru/about' })
    await load()
    click('#menu')
    draw({ path: '/ru/about', heights: [1000, 0, 1000], to: '/about' })
    await load('/about')
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 1500 - 300, behavior: 'instant' })
  })

  it('moves the reader once: a reload after it is the browser’s', async () => {
    draw({ path: '/about', scrollY: 1200, heights: [1000, 1000], to: '/ru/about' })
    await load()
    click('#menu')
    draw({ path: '/ru/about', heights: [1000, 1000], to: '/about' })
    await load('/about')
    await load('/about')
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  describe('while the page is still building itself', () => {
    /** A switch from half way down the third section, to a page whose sections are all 1000 px. */
    async function switchLanguage() {
      draw({ path: '/', scrollY: 2200, heights: [1000, 1000, 1000], to: '/ru' })
      await load()
      click('#menu')
      draw({ path: '/ru', heights: [1000, 1000, 1000], to: '/' })
      await load('/')
    }

    it('holds the place when a section above it grows, as the work cards do once the app starts', async () => {
      await switchLanguage()
      expect(watch.observe).toHaveBeenCalledExactlyOnceWith(document.querySelector('main'))
      draw({ path: '/ru', scrollY: 2200, heights: [1000, 1100, 1000], to: '/' })
      watch.grow()
      expect(scrollTo).toHaveBeenLastCalledWith({ top: 2300, behavior: 'instant' })
    })

    it.each(['wheel', 'pointerdown', 'keydown'])('lets go at the reader’s own %s', async (type) => {
      await switchLanguage()
      expect(watch.disconnect).not.toHaveBeenCalled()
      window.dispatchEvent(new Event(type))
      expect(watch.disconnect).toHaveBeenCalled()
    })

    it('holds alone: the browser’s own scroll anchoring would move the page a second time', async () => {
      const { style } = document.documentElement
      await switchLanguage()
      expect(style.getPropertyValue('overflow-anchor')).toBe('none')
      window.dispatchEvent(new Event('wheel'))
      expect(style.getPropertyValue('overflow-anchor')).toBe('')
    })

    it('leaves alone a page the app went on to, as with the browser’s Back', async () => {
      await switchLanguage()
      draw({ path: '/ru/work', heights: [1000, 1000, 1000], to: '/work' })
      watch.grow()
      expect(scrollTo).toHaveBeenCalledTimes(1)
    })

    it('lets go by itself after five seconds', async () => {
      vi.useFakeTimers()
      await switchLanguage()
      vi.advanceTimersByTime(4999)
      expect(watch.disconnect).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(watch.disconnect).toHaveBeenCalled()
      expect(document.documentElement.style.getPropertyValue('overflow-anchor')).toBe('')
    })
  })

  it.each([
    ['typed or opened from a bookmark', ''],
    ['reached from another page of the site', '/work'],
    ['reached from another site, which gives its origin alone', 'https://example.com/'],
  ])('doesn’t read storage for a page %s, since the first read holds up the first paint', async (_, from) => {
    const read = vi.spyOn(Storage.prototype, 'getItem')
    draw({ path: '/', heights: [1000, 1000], to: '/ru' })
    await load(from)
    expect(read).not.toHaveBeenCalled()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(watch.observe).not.toHaveBeenCalled()
  })

  it('forgets a place whose page never came', async () => {
    draw({ path: '/about', scrollY: 1200, heights: [1000, 1000], to: '/ru/about' })
    await load()
    click('#menu')
    expect(sessionStorage).toHaveLength(1)
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    click('#menu')
    expect(sessionStorage).toHaveLength(0)
  })

  it.each([
    ['at the top of the page', { scrollY: 0 }, {}],
    ['for a switch that leads to another page, as the Lab’s does', { path: '/lab/slow-query', to: '/ru' }, {}],
    ['for a click that opens a new tab', {}, { metaKey: true }],
  ])('leaves nothing %s', async (_, page, init) => {
    draw({ path: '/about', scrollY: 1200, heights: [1000, 1000], to: '/ru/about', ...page })
    await load()
    click('#menu', init)
    expect(sessionStorage).toHaveLength(0)
  })

  it('finds the home page in both languages', async () => {
    draw({ path: '/', scrollY: 1200, heights: [1000, 1000], to: '/ru' })
    await load()
    click('#menu')
    draw({ path: '/ru', heights: [1000, 1000], to: '/' })
    await load('/')
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 1200, behavior: 'instant' })
  })

  it('lets the switch work where storage is refused', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('refused', 'SecurityError')
    })
    draw({ path: '/about', heights: [1000], to: '/ru/about' })
    await expect(load('/ru/about')).resolves.toBeUndefined()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('asks for the other language’s page ahead, but only once the page has loaded and is idle', async () => {
    const idle = vi.fn<(run: () => void) => number>()
    vi.stubGlobal('requestIdleCallback', idle)
    const rules = () => document.head.querySelector('script[type=speculationrules]')
    draw({ path: '/about', heights: [1000], to: '/ru/about' })
    await load()
    expect(idle).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('load'))
    expect(rules()).toBeNull()
    idle.mock.calls[0]![0]()
    expect(JSON.parse(rules()!.textContent)).toEqual({ prefetch: [{ where: { selector_matches: 'a[hreflang]' }, eagerness: 'moderate' }] })
    rules()!.remove()
  })
})

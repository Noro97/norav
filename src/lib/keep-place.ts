/**
 * Keeps the reader's place when they switch language, and fetches the other page ahead.
 *
 * The other language is another page, loaded whole (LanguageSwitch), so it opened at its
 * top: a reader who switched in the footer lost where they were. The two pages hold the
 * same sections in the same order, but not at the same heights, so the place is a section
 * and how far down it the reader was, not a number of pixels.
 *
 * vite-keep-place-plugin.ts writes this file into the end of every page's body as a plain
 * script. There it runs once the page's markup is parsed, ahead of the entry script, so the
 * reader doesn't watch the page open at its top and jump, and the switch works before
 * hydration too. So it imports nothing, and runs when it is loaded.
 */

/** Where the reader was, left by one page for the next. Its own name in sessionStorage, read once. */
const KEY = 'norav:place'

interface Place {
  /** The address it is for. */
  path: string
  /** Which of the page's boxes the reader was on, by its place in `boxes`. */
  box: number
  /** How far down that box, from 0 to 1. */
  at: number
  /** The height in the window that point stays at. */
  y: number
}

/**
 * The boxes of the page's sections, then of its footer. A section's wrapper is `display: contents`
 * (BlockRenderer), so the box is its first child. One that draws nothing has none, and keeps its
 * number: it may draw in the other language.
 */
const boxes = () =>
  [...document.querySelectorAll('main > *, #root > footer')].map((element) =>
    (element.classList.contains('contents') ? element.firstElementChild : element)?.getBoundingClientRect(),
  )

/** An address without its language or a trailing slash. */
const pageOf = (path: string) => path.replace(/^\/ru(?=\/|$)/, '').replace(/\/$/, '')

function leave(event: MouseEvent) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[hreflang]')
  if (!link) return
  // One left by a switch whose page never came.
  sessionStorage.removeItem(KEY)
  // The Lab is English only, so its switch leads to another page, which starts at its top.
  if (!window.scrollY || pageOf(link.pathname) !== pageOf(window.location.pathname)) return

  // The switch in the footer stays under the pointer. The menu's is fixed, so the text a third of the way down does.
  const y = link.closest('#root > footer') ? link.getBoundingClientRect().top : window.innerHeight / 3
  const all = boxes()
  const box = all.reduce((last, rect, index) => (rect?.height && rect.top <= y ? index : last), -1)
  const rect = all[box]
  if (!rect) return
  const place: Place = { path: link.pathname, box, at: (y - rect.top) / rect.height, y }
  sessionStorage.setItem(KEY, JSON.stringify(place))
}

/** Whether the reader came here from this page in the other language. */
function switched() {
  if (!document.referrer) return false
  const from = new URL(document.referrer)
  return from.origin === window.location.origin && pageOf(from.pathname) === pageOf(window.location.pathname)
}

function arrive() {
  // The first read of storage holds up the first paint (about 10 ms on CI's runner), so only a switch pays for it.
  if (!switched()) return
  const saved = sessionStorage.getItem(KEY)
  if (!saved) return
  sessionStorage.removeItem(KEY)
  const { path, box, at, y } = JSON.parse(saved) as Place
  const rect = path === window.location.pathname ? boxes()[box] : undefined
  // Instant: the page scrolls smoothly (index.css), and the reader has not travelled.
  if (rect) window.scrollTo({ top: window.scrollY + rect.top + at * rect.height - y, behavior: 'instant' })
}

/**
 * Asks for the other language's page while its switch is pointed at or pressed. The rule is added
 * once the page has loaded and is idle: written in the page's markup, it held up the first paint on
 * CI's runner. Chrome and Edge read it, and elsewhere the switch works without it.
 */
function fetchAhead() {
  window.requestIdleCallback?.(() => {
    const rules = document.createElement('script')
    rules.type = 'speculationrules'
    rules.textContent = JSON.stringify({ prefetch: [{ where: { selector_matches: 'a[hreflang]' }, eagerness: 'moderate' }] })
    document.head.append(rules)
  })
}

/** A browser that refuses storage opens the other language at its top, as before. */
function quietly<T extends unknown[]>(run: (...args: T) => void) {
  return (...args: T) => {
    try {
      run(...args)
    } catch {
      // Nothing to say: the place is lost, and the switch still works.
    }
  }
}

quietly(arrive)()
document.addEventListener('click', quietly(leave))
window.addEventListener('load', fetchAhead, { once: true })

export {}

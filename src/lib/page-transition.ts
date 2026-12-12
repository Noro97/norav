/**
 * A move between pages as one motion: the old page crossfades into the new,
 * and a row's title travels into the next page's H1.
 *
 * react-router offers view transitions only to a data router, and the site runs
 * `BrowserRouter`, which renders a navigation in a React transition. So the
 * router is asked to navigate inside `document.startViewTransition`, and the
 * transition's update waits for `pageDrawn()`, which App calls once the new
 * address is committed and scrolled. The browser captures the new page there.
 *
 * Progressive: without view transitions a click navigates at once, as before.
 * While the update runs the browser shows a frozen frame, so a click whose next
 * page hasn't loaded within `READY_WAIT_MS` goes without the transition rather
 * than freeze the page while it loads.
 */

/** Names the element that travels: a row's heading, then the next page's H1 (index.css). */
const TITLE = 'data-page-title'

/** How long a click waits for the next page's sections before it goes without a transition. */
export const READY_WAIT_MS = 400

/** Past this the transition captures whatever is drawn, rather than hold the frozen frame. */
const DRAWN_WAIT_MS = 1000

let drawn: (() => void) | undefined
let latest = 0

/** Called once the router has drawn the new address and scrolled it, from App. */
export function pageDrawn(): void {
  const resolve = drawn
  drawn = undefined
  resolve?.()
}

interface PageTransition {
  /** Navigates. */
  go: () => void
  /** Settles once the next page's sections have loaded. */
  ready: Promise<unknown>
  /** The heading the clicked link is the text of, which becomes the next page's H1. */
  title: Element | null
}

const later = (ms: number) => new Promise<false>((resolve) => setTimeout(() => resolve(false), ms))

export function transitionTo({ go, ready, title }: PageTransition): void {
  if (typeof document.startViewTransition !== 'function') {
    go()
    return
  }
  const ticket = ++latest
  const from = window.location.href
  const loaded = ready.then(
    () => true,
    () => false,
  )
  void Promise.race([loaded, later(READY_WAIT_MS)]).then((isLoaded) => {
    // A newer click, or Back, or a link that went at once, has moved on.
    if (ticket !== latest || window.location.href !== from) return
    if (isLoaded) animate(go, title)
    else go()
  })
}

function animate(go: () => void, title: Element | null) {
  // Only what this transition named is cleared, so a newer one keeps its own.
  const named: Element[] = []
  const name = (element: Element | null | undefined) => {
    element?.setAttribute(TITLE, '')
    if (element) named.push(element)
  }
  // Under reduced motion nothing travels: the page only crossfades.
  const moving = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? null : title
  name(moving)

  const update = () =>
    new Promise<void>((resolve) => {
      pageDrawn()
      drawn = resolve
      setTimeout(resolve, DRAWN_WAIT_MS)
      go()
    }).then(() => {
      if (!moving) return
      moving.removeAttribute(TITLE)
      name(document.querySelector('main h1'))
    })

  const transition = document.startViewTransition(update)
  // A transition the browser skips, in a hidden tab or for a newer one, rejects these.
  transition.ready.catch(() => {})
  transition.updateCallbackDone.catch(() => {})
  transition.finished
    .catch(() => {})
    .finally(() => named.forEach((element) => element.removeAttribute(TITLE)))
}

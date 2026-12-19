import { bringToTop, isCovered, slotsOf } from './geometry'

/**
 * Keeps the cards as tall as the tallest, so none shows below the one over it, and tells the
 * stylesheet that height, which docks a card taller than the screen by its bottom. Returns the stop.
 */
function keepLevel(list: HTMLElement): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {}
  const cards = slotsOf(list).flatMap((slot) => (slot.firstElementChild instanceof HTMLElement ? [slot.firstElementChild] : []))
  const level = () => {
    list.style.removeProperty('--card-height')
    const tallest = Math.max(0, ...cards.map((card) => card.offsetHeight))
    list.style.setProperty('--card-height', `${tallest}px`)
  }
  const observer = new ResizeObserver(level)
  cards.forEach((card) => observer.observe(card))
  return () => {
    observer.disconnect()
    list.style.removeProperty('--card-height')
  }
}

/**
 * Brings a covered card back: when a pointer finds its row, and when the keyboard reaches its link,
 * which would otherwise stand on something out of sight. A press from the keyboard or a screen reader,
 * or a click that asks for a new tab, always opens the page. On the list itself, since the site's own
 * link handler (`useRouterLinks`) listens below React's and would have left for the page already.
 */
function answerRows(list: HTMLElement): () => void {
  const listening = new AbortController()
  const { signal } = listening
  const cardOf = (event: Event) => slotsOf(list).findIndex((slot) => event.target instanceof Node && slot.contains(event.target))
  list.addEventListener(
    'click',
    (event) => {
      const byPointer = event.detail > 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
      const index = cardOf(event)
      if (!byPointer || !isCovered(list, index)) return
      event.preventDefault()
      bringToTop(list, index)
    },
    { signal },
  )
  list.addEventListener(
    'focusin',
    (event) => {
      if (event.target instanceof Element && event.target.matches(':focus-visible')) bringToTop(list, cardOf(event))
    },
    { signal },
  )
  return () => listening.abort()
}

/** What the stack needs of a script, once the page is live. Returns the stop. */
export function tendStack(list: HTMLElement): () => void {
  const stops = [keepLevel(list), answerRows(list)]
  return () => stops.forEach((stop) => stop())
}

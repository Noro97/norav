/**
 * Where the cards of a stack stand. After "Stacking Cards" by vora-aryan
 * (https://21st.dev/@vora-aryan/components/prestige-stacking-cards, MIT): the numbers are its own;
 * the docking is CSS `position: sticky` (`work-stack.css`), so it needs no script.
 */

/** How much smaller a covered card gets for each card that will lie over it. */
const SHRINK = 0.04
/** How much darker, for each card over it, and the darkest one gets. */
const SHADE = 0.06
const DARKEST = 0.18
/** How far into its picture a card comes up, settling to the whole of it as it docks. */
const ZOOM = 1.3

export interface SlotPlace {
  /** How far the list's top has gone above the viewport's when the card comes in from below. */
  enter: number
  /** The same, when it docks. */
  dock: number
}

export interface CardLook {
  scale: number
  shade: number
  zoom: number
}

const ratio = (value: number, from: number, to: number) =>
  to > from ? Math.min(1, Math.max(0, (value - from) / (to - from))) : Number(value >= to)

/** How each card looks with the list's top `scrolled` pixels above the viewport's. */
export function looksAt(scrolled: number, places: readonly SlotPlace[]): CardLook[] {
  const last = places.length - 1
  const end = places[last]?.dock ?? 0
  return places.map(({ enter, dock }, index) => {
    const over = last - index
    // The top card is never covered.
    const covered = over === 0 ? 0 : ratio(scrolled, dock, end)
    return {
      scale: 1 - over * SHRINK * covered,
      shade: Math.min(over * SHADE, DARKEST) * covered,
      zoom: ZOOM - (ZOOM - 1) * ratio(scrolled, enter, dock),
    }
  })
}

/** A stack's slots, one to a card. */
export const slotsOf = (list: HTMLElement) => [...list.children].filter((child): child is HTMLElement => child instanceof HTMLElement)

const pixels = (value: string) => Number.parseFloat(value) || 0

/** Where each slot enters and docks. A slot's own box can't say: once docked, it moves with the page. */
export function placesIn(list: HTMLElement): SlotPlace[] {
  const gap = pixels(getComputedStyle(list).rowGap)
  let flow = 0
  return slotsOf(list).map((slot) => {
    const place = { enter: flow - window.innerHeight, dock: flow - pixels(getComputedStyle(slot).top) }
    flow += slot.offsetHeight + gap
    return place
  })
}

/**
 * Scrolls until a card is on top with its row in view: one taller than the screen docks by its bottom,
 * so it stops short of that, under the header (`scroll-margin-top`). A list that doesn't stack, under
 * reduced motion, is left where it is.
 */
export function bringToTop(list: HTMLElement, index: number): void {
  const slot = slotsOf(list)[index]
  const place = placesIn(list)[index]
  if (!slot || !place) return
  const { position, top, scrollMarginTop } = getComputedStyle(slot)
  if (position !== 'sticky') return
  const short = Math.max(0, pixels(scrollMarginTop) - pixels(top))
  window.scrollTo({ top: window.scrollY + list.getBoundingClientRect().top + place.dock - short })
}

/** Whether the next card lies over more than half of this one. */
export function isCovered(list: HTMLElement, index: number): boolean {
  const slots = slotsOf(list)
  const [slot, next] = [slots[index], slots[index + 1]]
  const card = slot?.firstElementChild
  if (!card || !next) return false
  const { top, height } = card.getBoundingClientRect()
  return next.getBoundingClientRect().top < top + height / 2
}

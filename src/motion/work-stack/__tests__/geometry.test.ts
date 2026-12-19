import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bringToTop, isCovered, looksAt, placesIn } from '../geometry'

/** Three cards a screen apart: each comes in 800 px before it docks. */
const PLACES = [
  { enter: -900, dock: -100 },
  { enter: -300, dock: 500 },
  { enter: 300, dock: 1100 },
]

describe('looksAt', () => {
  it('leaves every card whole, level and unshaded before the stack begins', () => {
    for (const look of looksAt(-100, PLACES)) expect(look).toMatchObject({ scale: 1, shade: 0 })
  })

  it('sets a covered card back by how many lie over it, once the last has docked', () => {
    const looks = looksAt(1100, PLACES)
    expect(looks.map((look) => look.scale)).toEqual([0.92, 0.96, 1])
    expect(looks.map((look) => look.shade)).toEqual([0.12, 0.06, 0])
  })

  it('never darkens a card past the limit, however many lie over it', () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ enter: index * 100 - 50, dock: index * 100 }))
    expect(looksAt(9999, many)[0]!.shade).toBe(0.18)
  })

  it('settles a picture to the whole of it exactly as its card docks', () => {
    expect(looksAt(-300, PLACES)[1]!.zoom).toBeCloseTo(1.3)
    expect(looksAt(100, PLACES)[1]!.zoom).toBeCloseTo(1.15)
    expect(looksAt(500, PLACES)[1]!.zoom).toBe(1)
    expect(looksAt(5000, PLACES)[1]!.zoom).toBe(1)
  })

  it('holds for one card, and for none', () => {
    expect(looksAt(50, [{ enter: -700, dock: 0 }])).toEqual([{ scale: 1, shade: 0, zoom: 1 }])
    expect(looksAt(50, [])).toEqual([])
  })
})

describe('a list in the page', () => {
  let list: HTMLUListElement

  const size = (element: Element, height: number) => Object.defineProperty(element, 'offsetHeight', { configurable: true, value: height })

  beforeEach(() => {
    list = document.createElement('ul')
    list.style.rowGap = '20px'
    list.innerHTML = '<li style="position: sticky; top: 80px"><div></div></li><li style="position: sticky; top: 140px"><div></div></li>'
    for (const slot of list.children) size(slot, 400)
    document.body.append(list)
  })
  afterEach(() => {
    list.remove()
    vi.restoreAllMocks()
  })

  it('reads where each card enters and docks from the flow, not from where it stands', () => {
    const screen = window.innerHeight
    expect(placesIn(list)).toEqual([
      { enter: -screen, dock: -80 },
      { enter: 420 - screen, dock: 280 },
    ])
  })

  it('scrolls to where the card docks, and not at all when the list does not stack', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue({ top: 1000 } as DOMRect)
    bringToTop(list, 1)
    expect(scrollTo).toHaveBeenCalledWith({ top: 1280 })
    bringToTop(list, 7)
    for (const slot of list.children) (slot as HTMLElement).style.position = 'relative'
    bringToTop(list, 1)
    expect(scrollTo).toHaveBeenCalledOnce()
  })

  it("stops with a tall card's row under the header, not where its bottom docks", () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue({ top: 1000 } as DOMRect)
    Object.assign((list.children[1] as HTMLElement).style, { top: '-180px', scrollMarginTop: '60px' })
    bringToTop(list, 1)
    expect(scrollTo).toHaveBeenCalledWith({ top: 1360 })
  })

  it('never calls the last card covered', () => {
    expect(isCovered(list, 1)).toBe(false)
  })
})

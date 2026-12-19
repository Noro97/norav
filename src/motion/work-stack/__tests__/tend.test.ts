import { fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tendStack } from '../tend'

const SLOT = '<li style="position: sticky; top: 80px"><div class="work-sheet"><a href="#case">Case</a></div></li>'
const box = (top: number, height = 400) => ({ top, height }) as DOMRect

describe('tendStack', () => {
  let main: HTMLElement
  let list: HTMLUListElement
  let links: HTMLAnchorElement[]
  let level: () => void
  let stop: () => void
  const scrollTo = vi.fn()
  /** Stands where `useRouterLinks` does: round the list, leaving for any click nobody has answered. */
  const leave = vi.fn((event: Event) => {
    if (!event.defaultPrevented) left()
    event.preventDefault()
  })
  const left = vi.fn()

  const size = (element: Element, height: number) => Object.defineProperty(element, 'offsetHeight', { configurable: true, value: height })
  const nextCardAt = (top: number) => vi.spyOn(list.children[1]!, 'getBoundingClientRect').mockReturnValue(box(top))

  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
      frame(0)
      return 1
    })
    vi.spyOn(window, 'scrollTo').mockImplementation(scrollTo)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          level = callback
        }
        observe() {}
        disconnect() {}
      },
    )
    main = document.createElement('main')
    main.innerHTML = `<ul>${SLOT}${SLOT}</ul>`
    main.addEventListener('click', leave)
    document.body.append(main)
    list = main.querySelector('ul')!
    links = [...main.querySelectorAll('a')]
    vi.spyOn(list.children[0]!.firstElementChild!, 'getBoundingClientRect').mockReturnValue(box(80))
    stop = tendStack(list)
  })
  afterEach(() => {
    stop()
    main.remove()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    scrollTo.mockReset()
    left.mockReset()
  })

  it("brings a covered card back at a click on its row, before the site's links can leave the page", () => {
    nextCardAt(144)
    fireEvent.click(links[0]!, { detail: 1 })
    expect(scrollTo).toHaveBeenCalledOnce()
    expect(left).not.toHaveBeenCalled()
  })

  it.each([
    ['the keyboard', { detail: 0 }],
    ['a click for a new tab', { detail: 1, metaKey: true }],
  ])('opens the page for %s, covered or not', (_name, init) => {
    nextCardAt(144)
    fireEvent.click(links[0]!, init)
    expect(left).toHaveBeenCalledOnce()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('opens the page of the card on top, and of one the next is still coming up to', () => {
    nextCardAt(600)
    fireEvent.click(links[0]!, { detail: 1 })
    fireEvent.click(links[1]!, { detail: 1 })
    expect(left).toHaveBeenCalledTimes(2)
  })

  it('brings up a card low on the screen when the keyboard reaches it, and not when a pointer presses it', () => {
    nextCardAt(window.innerHeight - 50)
    const visible = vi.spyOn(links[1]!, 'matches').mockReturnValue(false)
    fireEvent.focusIn(links[1]!)
    expect(scrollTo).not.toHaveBeenCalled()
    visible.mockReturnValue(true)
    fireEvent.focusIn(links[1]!)
    expect(scrollTo).toHaveBeenCalledOnce()
  })

  it('leaves the page where it is when the keyboard reaches a card already in view', () => {
    nextCardAt(window.innerHeight - 50)
    vi.spyOn(links[0]!, 'matches').mockReturnValue(true)
    fireEvent.focusIn(links[0]!)
    expect(scrollTo).not.toHaveBeenCalled()
    nextCardAt(144)
    fireEvent.focusIn(links[0]!)
    expect(scrollTo).toHaveBeenCalledOnce()
  })

  it('makes every card as tall as the tallest, and lets go of everything when it stops', () => {
    size(list.children[0]!.firstElementChild!, 380)
    size(list.children[1]!.firstElementChild!, 430)
    level()
    expect(list.style.getPropertyValue('--card-height')).toBe('430px')
    stop()
    expect(list.style.getPropertyValue('--card-height')).toBe('')
    nextCardAt(144)
    fireEvent.click(links[0]!, { detail: 1 })
    expect(scrollTo).not.toHaveBeenCalled()
  })
})

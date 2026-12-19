import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { start } from '../motion'

const SLOT = '<li><div class="work-sheet"><div class="work-shot"><img alt=""></div><span class="work-shade"></span></div></li>'

describe("the stack's depth", () => {
  let root: HTMLDivElement
  let frames: FrameRequestCallback[]
  const flush = () => frames.splice(0).forEach((frame) => frame(0))
  const scrolledBy = (pixels: number) => {
    vi.spyOn(root.querySelector('ul')!, 'getBoundingClientRect').mockReturnValue({ top: -pixels } as DOMRect)
    window.dispatchEvent(new Event('scroll'))
    flush()
  }
  const styles = () => [...root.querySelectorAll<HTMLElement>('.work-sheet, .work-shade, img')].map((element) => element.getAttribute('style') ?? '')

  beforeEach(() => {
    frames = []
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame))
    vi.stubGlobal('cancelAnimationFrame', () => frames.splice(0))
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
    root = document.createElement('div')
    root.innerHTML = `<ul data-layout="cards">${SLOT}${SLOT}</ul>`
    for (const slot of root.querySelectorAll('li')) {
      Object.defineProperty(slot, 'offsetHeight', { value: 400 })
      vi.spyOn(slot, 'getBoundingClientRect').mockReturnValue({ top: window.innerHeight + 10 } as DOMRect)
    }
    document.body.append(root)
  })
  afterEach(() => {
    root.remove()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('sets the covered card back as the next one docks, and not the top one', () => {
    start(root, { mode: 'full' }).play()
    scrolledBy(400)
    const [under, over] = root.querySelectorAll<HTMLElement>('.work-sheet')
    expect(under!.style.transform).toBe('scale(0.96)')
    expect(under!.querySelector<HTMLElement>('.work-shade')!.style.opacity).toBe('0.06')
    expect(over!.style.transform).toBe('')
  })

  it('holds while paused, goes on when played, and leaves nothing behind when stopped', () => {
    const handle = start(root, { mode: 'full' })
    handle.play()
    scrolledBy(0)
    handle.pause()
    const held = styles()
    scrolledBy(400)
    expect(styles()).toEqual(held)
    handle.play()
    scrolledBy(400)
    expect(styles()).not.toEqual(held)
    handle.stop()
    expect(styles().filter(Boolean)).toEqual([])
  })

  it('does not bring a picture closer that was in view when the motion arrived', () => {
    vi.spyOn(root.querySelectorAll('li')[1]!, 'getBoundingClientRect').mockReturnValue({ top: 300 } as DOMRect)
    start(root, { mode: 'full' }).play()
    scrolledBy(100)
    expect(root.querySelectorAll('img')[1]!.style.transform).toBe('')
  })

  it('moves nothing for a reader who asked for less motion', () => {
    start(root, { mode: 'gentle' }).play()
    scrolledBy(400)
    expect(styles().filter(Boolean)).toEqual([])
  })
})

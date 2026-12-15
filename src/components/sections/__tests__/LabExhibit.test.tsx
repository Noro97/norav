import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LAB_CHANNEL } from '@norav/content-schema'
import { LabExhibit } from '../lab/LabExhibit'

const useBlock = vi.hoisted(() => vi.fn())
const useCollection = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock, useCollection }))

const globe = {
  id: 'globe',
  slug: 'globe',
  data: { title: 'Bottleneck Globe', line: 'Trade routes on a globe.', href: '/lab/globe', poster: '/assets/lab/globe-v1.webp', clip: '' },
}

const page = (exhibit = 'globe') => ({
  anchorId: null,
  content: { backLabel: 'Lab', fullscreenLabel: 'Full screen', exitLabel: 'Exit full screen' },
  settings: { exhibit },
})

function Where() {
  return <output aria-label="where">{useLocation().pathname}</output>
}

function show() {
  const view = render(
    <MemoryRouter initialEntries={['/lab/globe']}>
      <main className="relative z-10">
        <LabExhibit blockId="exhibit" first />
      </main>
      <Where />
    </MemoryRouter>,
  )
  const frame = view.container.querySelector('iframe')
  const poster = () => view.container.querySelector('img')
  return { ...view, frame, poster }
}

/** A message as the Lab's frame posts it, from that frame's window and this page's origin unless said otherwise. */
function post(frame: HTMLIFrameElement | null, data: unknown, from: { source?: Window | null; origin?: string } = {}) {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data,
        source: from.source === undefined ? frame?.contentWindow : from.source,
        origin: from.origin ?? window.location.origin,
      }),
    )
  })
}

describe('LabExhibit', () => {
  beforeEach(() => {
    useBlock.mockReturnValue(page())
    useCollection.mockReturnValue([globe])
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.documentElement.style.overflow = ''
  })

  it('shows the exhibit’s name and line, a link back to the index, and the exhibit in a frame from this site', () => {
    const { frame } = show()
    expect(screen.getByRole('heading', { level: 1, name: 'Bottleneck Globe' })).toBeInTheDocument()
    expect(screen.getByText('Trade routes on a globe.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Lab' })).toHaveAttribute('href', '/lab')
    expect(frame).toHaveAttribute('src', '/lab/embed?embed=1#globe')
    expect(frame).toHaveAttribute('title', 'Bottleneck Globe')
    // Any exhibit may go full screen on its own; only avatar listens and only Hands-free watches.
    const allow = frame?.getAttribute('allow')?.split(';').map((feature) => feature.trim())
    expect(allow).toEqual(expect.arrayContaining(['fullscreen', "microphone 'none'", "camera 'none'"]))
    expect(allow).not.toContain('microphone')
    expect(allow).not.toContain('camera')
    expect(frame).not.toHaveAttribute('sandbox')
  })

  it('lets only the exhibit that watches use the camera', () => {
    useBlock.mockReturnValue(page('hands-free'))
    useCollection.mockReturnValue([
      globe,
      { id: 'hands-free', slug: 'hands-free', data: { ...globe.data, title: 'Hands-free', href: '/lab/hands-free' } },
    ])
    const { frame } = show()
    const allow = frame?.getAttribute('allow')?.split(';').map((feature) => feature.trim())
    expect(allow).toContain('camera')
    expect(allow).not.toContain("camera 'none'")
    expect(allow).toContain("microphone 'none'")
  })

  it('lets only the exhibit that listens use the microphone', () => {
    useBlock.mockReturnValue(page('avatar'))
    useCollection.mockReturnValue([
      globe,
      { id: 'avatar', slug: 'avatar', data: { ...globe.data, title: 'Voice State Cloud', href: '/lab/avatar' } },
    ])
    const { frame } = show()
    const allow = frame?.getAttribute('allow')?.split(';').map((feature) => feature.trim())
    expect(allow).toContain('microphone')
    expect(allow).not.toContain("microphone 'none'")
    expect(allow).toContain("camera 'none'")
  })

  it('gives the next exhibit a new frame with its own policy, so the camera stays with the one that watches', () => {
    const handsFree = { id: 'hands-free', slug: 'hands-free', data: { ...globe.data, title: 'Hands-free', href: '/lab/hands-free' } }
    useBlock.mockReturnValue(page('hands-free'))
    useCollection.mockReturnValue([globe, handsFree])
    const view = show()
    useBlock.mockReturnValue(page('globe'))
    view.rerender(
      <MemoryRouter initialEntries={['/lab/globe']}>
        <main className="relative z-10">
          <LabExhibit blockId="exhibit" first />
        </main>
      </MemoryRouter>,
    )
    const next = view.container.querySelector('iframe')
    expect(next).not.toBe(view.frame)
    expect(next).toHaveAttribute('src', '/lab/embed?embed=1#globe')
    expect(next?.getAttribute('allow')).toContain("camera 'none'")
  })

  it('keeps the poster over the frame until that exhibit says it has drawn', () => {
    const { frame, poster } = show()
    expect(poster()).toHaveAttribute('src', '/assets/lab/globe-v1.webp')
    post(frame, { channel: LAB_CHANNEL, type: 'ready', id: 'avatar', title: 'Voice State Cloud' })
    expect(poster()).not.toBeNull()
    post(frame, { channel: LAB_CHANNEL, type: 'ready', id: 'globe', title: 'Bottleneck Globe' })
    expect(poster()).toBeNull()
  })

  it('listens only to its own frame, from this site’s origin', () => {
    const { frame, poster } = show()
    const ready = { channel: LAB_CHANNEL, type: 'ready', id: 'globe', title: 'Bottleneck Globe' }
    post(frame, ready, { origin: 'https://creative-lab-rho.vercel.app' })
    post(frame, ready, { source: window })
    expect(poster()).not.toBeNull()
    post(frame, { channel: LAB_CHANNEL, type: 'back' }, { origin: 'https://example.com' })
    expect(screen.getByRole('status', { name: 'where' })).toHaveTextContent('/lab/globe')
  })

  it('takes the poster off a while after the frame loads, for a Lab that never says it drew', () => {
    vi.useFakeTimers()
    const { frame, poster } = show()
    fireEvent.load(frame!)
    act(() => vi.advanceTimersByTime(5999))
    expect(poster()).not.toBeNull()
    act(() => vi.advanceTimersByTime(1))
    expect(poster()).toBeNull()
  })

  it('goes back to the index when the exhibit’s own back control asks', () => {
    const { frame } = show()
    post(frame, { channel: LAB_CHANNEL, type: 'back' })
    expect(screen.getByRole('status', { name: 'where' })).toHaveTextContent(/^\/lab$/)
  })

  it('covers the window where the browser has no full screen for an element, and Escape leaves', () => {
    const { container } = show()
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
    const stage = container.querySelector('iframe')!.parentElement!.parentElement!
    expect(stage.className).toContain('fixed inset-0')
    expect(document.documentElement.style.overflow).toBe('hidden')
    // Over the site's fixed header, which <main> otherwise stacks under.
    expect(container.querySelector('main')!.style.zIndex).toBe('60')
    expect(screen.getAllByText('Bottleneck Globe')).toHaveLength(2)
    // A dialog over the page: focus on the way out, and the page under it out of reach.
    expect(screen.getByRole('dialog', { name: 'Bottleneck Globe' })).toBe(stage)
    expect(screen.getByRole('button', { name: 'Exit full screen' })).toHaveFocus()
    const heading = screen.getByRole('link', { name: 'Lab', hidden: true }).parentElement!
    expect(screen.getByRole('status', { hidden: true }).inert).toBe(true)
    expect(heading.inert).toBe(true)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(stage.className).not.toContain('fixed')
    expect(stage).not.toHaveAttribute('role')
    expect(document.documentElement.style.overflow).toBe('')
    expect(container.querySelector('main')!.style.zIndex).toBe('')
    expect(heading.inert).toBe(false)
    expect(screen.getByRole('status').inert).toBe(false)
    expect(screen.queryByRole('button', { name: 'Exit full screen' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Full screen' })).toHaveFocus()
  })

  it('leaves the cover on Escape pressed inside the exhibit, whose page is this site’s', () => {
    const { frame } = show()
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    act(() => {
      frame!.contentWindow!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('follows the browser in and out of its full screen', () => {
    let element: Element | null = null
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => element })
    try {
      const { container } = show()
      element = container.querySelector('iframe')!.parentElement!.parentElement!
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'))
      })
      expect(screen.getByRole('button', { name: 'Exit full screen' })).toHaveFocus()
      // The browser's own full screen hides the page; it is no dialog of this one.
      expect(screen.queryByRole('dialog')).toBeNull()

      element = null
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'))
      })
      expect(screen.queryByRole('button', { name: 'Exit full screen' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Full screen' })).toHaveFocus()
    } finally {
      Reflect.deleteProperty(document, 'fullscreenElement')
    }
  })

  it('asks the browser for full screen on the stage where it can', () => {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true })
    const request = vi.fn().mockResolvedValue(undefined)
    HTMLElement.prototype.requestFullscreen = request
    try {
      const { container } = show()
      fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
      expect(request).toHaveBeenCalledTimes(1)
      expect(request.mock.contexts[0]).toBe(container.querySelector('iframe')!.parentElement!.parentElement)
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).requestFullscreen
      Reflect.deleteProperty(document, 'fullscreenEnabled')
    }
  })

  it('covers the window when the browser accepts the request for full screen and never acts on it', () => {
    vi.useFakeTimers()
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true })
    HTMLElement.prototype.requestFullscreen = () => new Promise<void>(() => {})
    try {
      const { container } = show()
      fireEvent.click(screen.getByRole('button', { name: 'Full screen' }))
      const stage = container.querySelector('iframe')!.parentElement!.parentElement!
      expect(stage.className).not.toContain('fixed')
      act(() => vi.advanceTimersByTime(1000))
      expect(stage.className).toContain('fixed inset-0')
      expect(screen.getByRole('button', { name: 'Exit full screen' })).toBeInTheDocument()
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).requestFullscreen
      Reflect.deleteProperty(document, 'fullscreenEnabled')
    }
  })

  it('draws nothing for an exhibit the Lab collection does not have', () => {
    useBlock.mockReturnValue(page('nothing'))
    const { container } = show()
    expect(container.querySelector('section')).toBeNull()
  })
})

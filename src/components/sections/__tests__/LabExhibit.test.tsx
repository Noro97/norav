import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LAB_CHANNEL } from '@norav/content-schema'
import { LabExhibit } from '../lab/LabExhibit'

const useBlock = vi.hoisted(() => vi.fn())
const useCollection = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock, useCollection }))

const thermal = {
  id: 'thermal',
  slug: 'thermal',
  data: { title: 'Heat Island Sandbox', line: 'Which measure cools which street.', href: '/lab/thermal', poster: '/assets/lab/thermal-v1.webp' },
}

const page = (exhibit = 'thermal') => ({
  anchorId: null,
  content: { backLabel: 'Lab', fullscreenLabel: 'Full screen', exitLabel: 'Exit full screen' },
  settings: { exhibit },
})

function Where() {
  return <output aria-label="where">{useLocation().pathname}</output>
}

function show() {
  const view = render(
    <MemoryRouter initialEntries={['/lab/thermal']}>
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
    useCollection.mockReturnValue([thermal])
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('is the exhibit alone, in a frame from this site under the header, named for a screen reader (owner, 2026-12-17)', () => {
    const { frame, container } = show()
    expect(screen.getByRole('heading', { level: 1, name: 'Heat Island Sandbox' })).toHaveClass('sr-only')
    // No line, no link back and no full-screen button between the reader and the exhibit.
    expect(screen.queryByText('Which measure cools which street.')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(container.querySelector('section')).toHaveStyle({ height: '100svh' })
    // Before the header's bar is measured, and in the prerendered page, the stage clears the bar at either width.
    expect(frame?.parentElement).toHaveClass('top-12', 'md:top-[4.5rem]')
    expect(frame).toHaveAttribute('src', '/lab/embed?embed=1#thermal')
    expect(frame).toHaveAttribute('title', 'Heat Island Sandbox')
    // Any exhibit may go full screen on its own; only Voice Booth listens, and only Hands-free watches.
    const allow = frame?.getAttribute('allow')?.split(';').map((feature) => feature.trim())
    expect(allow).toEqual(expect.arrayContaining(['fullscreen', "microphone 'none'", "camera 'none'"]))
    expect(allow).not.toContain('microphone')
    expect(allow).not.toContain('camera')
    expect(frame).not.toHaveAttribute('sandbox')
  })

  it('lets only the exhibit that watches use the camera', () => {
    useBlock.mockReturnValue(page('hands-free'))
    useCollection.mockReturnValue([
      thermal,
      { id: 'hands-free', slug: 'hands-free', data: { ...thermal.data, title: 'Hands-free', href: '/lab/hands-free' } },
    ])
    const { frame } = show()
    const allow = frame?.getAttribute('allow')?.split(';').map((feature) => feature.trim())
    expect(allow).toContain('camera')
    expect(allow).not.toContain("camera 'none'")
    expect(allow).toContain("microphone 'none'")
  })

  it.each([
    ['voice-booth', 'Voice Booth'],
    ['voice-to-text', 'Voice to Text'],
  ])('lets only the exhibits that listen use the microphone: %s', (id, title) => {
    useBlock.mockReturnValue(page(id))
    useCollection.mockReturnValue([thermal, { id, slug: id, data: { ...thermal.data, title, href: `/lab/${id}` } }])
    const { frame } = show()
    const allow = frame?.getAttribute('allow')?.split(';').map((feature) => feature.trim())
    expect(allow).toContain('microphone')
    expect(allow).not.toContain("microphone 'none'")
    expect(allow).toContain("camera 'none'")
  })

  it('gives the next exhibit a new frame with its own policy, so the camera stays with the one that watches', () => {
    const handsFree = { id: 'hands-free', slug: 'hands-free', data: { ...thermal.data, title: 'Hands-free', href: '/lab/hands-free' } }
    useBlock.mockReturnValue(page('hands-free'))
    useCollection.mockReturnValue([thermal, handsFree])
    const view = show()
    useBlock.mockReturnValue(page('thermal'))
    view.rerender(
      <MemoryRouter initialEntries={['/lab/thermal']}>
        <main className="relative z-10">
          <LabExhibit blockId="exhibit" first />
        </main>
      </MemoryRouter>,
    )
    const next = view.container.querySelector('iframe')
    expect(next).not.toBe(view.frame)
    expect(next).toHaveAttribute('src', '/lab/embed?embed=1#thermal')
    expect(next?.getAttribute('allow')).toContain("camera 'none'")
  })

  it('keeps the poster over the frame until that exhibit says it has drawn', () => {
    const { frame, poster } = show()
    expect(poster()).toHaveAttribute('src', '/assets/lab/thermal-v1.webp')
    post(frame, { channel: LAB_CHANNEL, type: 'ready', id: 'voice-booth', title: 'Voice Booth' })
    expect(poster()).not.toBeNull()
    post(frame, { channel: LAB_CHANNEL, type: 'ready', id: 'thermal', title: 'Heat Island Sandbox' })
    expect(poster()).toBeNull()
  })

  it('listens only to its own frame, from this site’s origin', () => {
    const { frame, poster } = show()
    const ready = { channel: LAB_CHANNEL, type: 'ready', id: 'thermal', title: 'Heat Island Sandbox' }
    post(frame, ready, { origin: 'https://creative-lab-rho.vercel.app' })
    post(frame, ready, { source: window })
    expect(poster()).not.toBeNull()
    post(frame, { channel: LAB_CHANNEL, type: 'back' }, { origin: 'https://example.com' })
    expect(screen.getByRole('status', { name: 'where' })).toHaveTextContent('/lab/thermal')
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

  it('draws nothing for an exhibit the Lab collection does not have', () => {
    useBlock.mockReturnValue(page('nothing'))
    const { container } = show()
    expect(container.querySelector('section')).toBeNull()
  })
})

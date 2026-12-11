import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useHoverClip } from '@/hooks/useHoverClip'

/** A card as the work index and the Lab teaser use the hook: one link, a still, and the clip over it. */
function Card({ src }: { src?: string }) {
  const clip = useHoverClip(src)
  return (
    <div data-testid="card" {...clip.triggers}>
      <a href="/demos/nexusroute">NexusRoute</a>
      {clip.mounted && <video data-testid="clip" data-showing={String(clip.showing)} src={src} muted playsInline {...clip.video} />}
    </div>
  )
}

const SRC = '/assets/work/nexusroute-v1.mp4'

/** What the visitor's device answers: a mouse or a finger, and whether they asked for less motion. */
function device({ hover = true, reducedMotion = false } = {}) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduced-motion') ? reducedMotion : hover,
    addEventListener() {},
    removeEventListener() {},
  }))
}

function saveData(on: boolean) {
  Object.defineProperty(navigator, 'connection', { value: on ? { saveData: true } : undefined, configurable: true })
}

const card = () => screen.getByTestId('card')
const clip = () => screen.queryByTestId('clip') as HTMLVideoElement | null

describe('useHoverClip', () => {
  beforeEach(() => {
    device()
    saveData(false)
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    saveData(false)
  })

  it('puts no clip in the page until a mouse points at the card, then plays it', () => {
    render(<Card src={SRC} />)
    expect(clip()).toBeNull()

    fireEvent.pointerEnter(card(), { pointerType: 'mouse' })
    expect(clip()?.getAttribute('src')).toBe(SRC)
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
  })

  it('pauses and rewinds when the pointer leaves, and plays again from the start', () => {
    render(<Card src={SRC} />)
    fireEvent.pointerEnter(card(), { pointerType: 'mouse' })
    const video = clip()!
    video.currentTime = 2.5

    fireEvent.pointerLeave(card(), { pointerType: 'mouse' })
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
    expect(video.currentTime).toBe(0)

    fireEvent.pointerEnter(card(), { pointerType: 'mouse' })
    expect(clip()).toBe(video)
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2)
  })

  it('plays for a keyboard user who tabs into the card, and stops when they tab out', () => {
    render(<Card src={SRC} />)
    fireEvent.focus(screen.getByRole('link'))
    expect(clip()).not.toBeNull()
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()

    fireEvent.blur(screen.getByRole('link'))
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
  })

  it('keeps playing while one of hover and focus remains, and stops when both have gone', () => {
    render(<Card src={SRC} />)
    fireEvent.focus(screen.getByRole('link'))
    fireEvent.pointerEnter(card(), { pointerType: 'mouse' })
    fireEvent.pointerLeave(card(), { pointerType: 'mouse' })
    expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled()

    fireEvent.blur(screen.getByRole('link'))
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
  })

  it('stops when the pointer leaves after a click, though the click left focus on the link', () => {
    render(<Card src={SRC} />)
    const link = screen.getByRole('link')
    fireEvent.pointerEnter(card(), { pointerType: 'mouse' })
    fireEvent.pointerDown(link, { pointerType: 'mouse' })
    fireEvent.focus(link)
    fireEvent.pointerUp(link, { pointerType: 'mouse' })
    fireEvent.pointerLeave(card(), { pointerType: 'mouse' })
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
  })

  it('loads nothing for a tap that focuses the link, on a laptop with a touch screen', () => {
    render(<Card src={SRC} />)
    const link = screen.getByRole('link')
    fireEvent.pointerDown(link, { pointerType: 'touch' })
    fireEvent.focus(link)
    fireEvent.pointerUp(link, { pointerType: 'touch' })
    expect(clip()).toBeNull()
  })

  it('still plays for the keyboard after a click elsewhere on the card', () => {
    render(<Card src={SRC} />)
    const link = screen.getByRole('link')
    fireEvent.pointerDown(card(), { pointerType: 'mouse' })
    fireEvent.pointerUp(card(), { pointerType: 'mouse' })
    fireEvent.focus(link)
    expect(clip()).not.toBeNull()
  })

  it('shows the clip only once it plays, and not if the pointer left before it did', () => {
    render(<Card src={SRC} />)
    fireEvent.pointerEnter(card(), { pointerType: 'mouse' })
    expect(clip()!.dataset.showing).toBe('false')

    fireEvent(clip()!, new Event('playing'))
    expect(clip()!.dataset.showing).toBe('true')

    fireEvent.pointerLeave(card(), { pointerType: 'mouse' })
    expect(clip()!.dataset.showing).toBe('false')
    fireEvent(clip()!, new Event('playing'))
    expect(clip()!.dataset.showing).toBe('false')
  })

  it('does nothing for a tap', () => {
    render(<Card src={SRC} />)
    fireEvent.pointerEnter(card(), { pointerType: 'touch' })
    expect(clip()).toBeNull()
  })

  it('does nothing on a device without a fine pointer, even for focus', () => {
    device({ hover: false })
    render(<Card src={SRC} />)
    fireEvent.pointerEnter(card(), { pointerType: 'mouse' })
    fireEvent.focus(screen.getByRole('link'))
    expect(clip()).toBeNull()
  })

  it('does nothing under reduced motion', () => {
    device({ reducedMotion: true })
    render(<Card src={SRC} />)
    fireEvent.pointerEnter(card(), { pointerType: 'mouse' })
    fireEvent.focus(screen.getByRole('link'))
    expect(clip()).toBeNull()
  })

  it('does nothing when the reader asked to save data', () => {
    saveData(true)
    render(<Card src={SRC} />)
    fireEvent.pointerEnter(card(), { pointerType: 'mouse' })
    expect(clip()).toBeNull()
  })

  it('does nothing without a clip', () => {
    render(<Card />)
    fireEvent.pointerEnter(card(), { pointerType: 'mouse' })
    expect(clip()).toBeNull()
  })

  it('swallows a play the browser refuses, and keeps the still', async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValue(new DOMException('blocked', 'NotAllowedError'))
    render(<Card src={SRC} />)
    await act(async () => {
      fireEvent.pointerEnter(card(), { pointerType: 'mouse' })
    })
    expect(clip()!.dataset.showing).toBe('false')
  })
})

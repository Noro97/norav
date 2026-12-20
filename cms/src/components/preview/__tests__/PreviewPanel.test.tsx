// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PREVIEW_CHANNEL, type SectionPatch } from '@norav/content-schema'
import { fakeAdmin, fakeServer, memoryStorage, Shell, type Call } from '@/test/admin'
import { PreviewPanel, type PreviewPanelProps } from '../PreviewPanel'

const SITE = 'http://site.test'
const PATCH: SectionPatch = { id: 'b1', content: [{ path: 'title', value: 'Typed' }], settings: [] }

class StageObserver {
  constructor(private readonly report: (entries: { contentRect: { width: number; height: number } }[]) => void) {}
  observe() {
    this.report([{ contentRect: { width: 720, height: 900 } }])
  }
  disconnect() {}
}

let calls: Call[]

function renderPanel(props: Partial<PreviewPanelProps> = {}, focus: string | null = null) {
  let minted = 0
  const fake = fakeServer((call) => {
    if (call.method === 'POST') {
      const token = `k${++minted}`
      return { body: { data: { url: `${SITE}/about/#preview=${token}`, expiresAt: '', token, site: SITE, path: '/about', scope: 'about', focus } } }
    }
    if (call.method === 'DELETE') return { body: { data: { revoked: true } } }
    return undefined
  })
  vi.stubGlobal('fetch', fake.fetch)
  calls = fake.calls
  const all: PreviewPanelProps = {
    ask: { page: 'about' },
    editable: true,
    selected: 'b1',
    patchFor: () => PATCH,
    saved: {},
    onClose: () => undefined,
    ...props,
  }
  const view = render(
    <Shell admin={fakeAdmin()}>
      <PreviewPanel {...all} />
    </Shell>,
  )
  const rerender = (next: Partial<PreviewPanelProps>) =>
    view.rerender(
      <Shell admin={fakeAdmin()}>
        <PreviewPanel {...all} {...next} />
      </Shell>,
    )
  return { ...view, rerender, user: userEvent.setup() }
}

/** The frame, once the panel listens to it: React runs the effect that does some time after it draws the frame, and on a busy machine a test got in between. */
async function framed() {
  const frame = (await waitFor(() => {
    const element = document.querySelector('iframe')
    if (!element) throw new Error('no frame yet')
    if (!vi.mocked(window.addEventListener).mock.calls.some(([type]) => type === 'message')) throw new Error('not listening yet')
    return element
  })) as HTMLIFrameElement
  const posted = vi.spyOn(frame.contentWindow!, 'postMessage')
  return { frame, posted }
}

function fromSite(frame: HTMLIFrameElement, body: object, origin = SITE) {
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { origin, source: frame.contentWindow, data: { channel: PREVIEW_CHANNEL, ...body } }))
  })
}

const types = (posted: { mock: { calls: unknown[][] } }) => posted.mock.calls.map((call) => (call[0] as { type: string }).type)

beforeEach(() => {
  vi.unstubAllGlobals()
  vi.stubGlobal('localStorage', memoryStorage())
  vi.stubGlobal('ResizeObserver', StageObserver)
  vi.spyOn(window, 'addEventListener')
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('PreviewPanel', () => {
  it('offers to try again when the site never answers, and then opens the frame afresh', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      renderPanel()
      const { frame } = await framed()
      await act(async () => {
        await Promise.resolve()
      })
      act(() => {
        vi.advanceTimersByTime(21_000)
      })
      expect(await screen.findByText(/The site did not answer/)).toBeTruthy()
      expect(screen.getByRole('status').textContent).toContain('Not open')
      act(() => screen.getByRole('button', { name: 'Try again' }).click())
      await waitFor(() => expect(document.querySelector('iframe')?.src).toContain('#preview=k2'))
      expect(document.querySelector('iframe')).not.toBe(frame)
      expect(screen.queryByText(/The site did not answer/)).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('asks for a key for the page and frames it with that key', async () => {
    renderPanel()
    const { frame } = await framed()
    expect(calls[0]).toMatchObject({ method: 'POST', url: '/api/admin/preview', body: { page: 'about', panel: true } })
    expect(frame.getAttribute('src')).toBe(`${SITE}/about/#preview=k1`)
    expect(frame.getAttribute('sandbox')).not.toContain('allow-top-navigation')
  })

  it('answers the site, and only the site, with what it may draw', async () => {
    renderPanel()
    const { frame, posted } = await framed()
    fromSite(frame, { type: 'ready' }, 'http://elsewhere.test')
    expect(posted).not.toHaveBeenCalled()

    fromSite(frame, { type: 'ready' })
    expect(posted).toHaveBeenCalledWith(
      { channel: PREVIEW_CHANNEL, type: 'hello', labels: { note: 'Note' }, editable: true, selected: 'b1', scale: 0.5 },
      SITE,
    )
  })

  it('sends the typed values and the open section once the draft is drawn', async () => {
    renderPanel()
    const { frame, posted } = await framed()
    fromSite(frame, { type: 'ready' })
    fromSite(frame, { type: 'shown' })
    expect(screen.getByRole('status').textContent).toContain('Live draft')
    expect(posted).toHaveBeenCalledWith({ channel: PREVIEW_CHANNEL, type: 'patch', patch: PATCH }, SITE)
    expect(posted).toHaveBeenCalledWith({ channel: PREVIEW_CHANNEL, type: 'select', id: 'b1' }, SITE)
    expect(posted).toHaveBeenCalledWith({ channel: PREVIEW_CHANNEL, type: 'scale', scale: 0.5 }, SITE)
  })

  it('has the frame read the draft again after a save', async () => {
    const { rerender } = renderPanel()
    const { frame, posted } = await framed()
    fromSite(frame, { type: 'ready' })
    posted.mockClear()
    rerender({ saved: {} })
    expect(types(posted)).toEqual(['refresh'])
  })

  it('marks the section that lists a collection’s rows, where nothing in the preview opens on a click', async () => {
    const onPick = vi.fn()
    renderPanel({ ask: { collection: 'experience' }, editable: false, selected: null, patchFor: undefined, onPick }, 'b9')
    const { frame, posted } = await framed()
    fromSite(frame, { type: 'ready' })
    expect(posted).toHaveBeenCalledWith(expect.objectContaining({ type: 'hello', editable: false, selected: 'b9' }), SITE)
    fromSite(frame, { type: 'pick', id: 'b2', page: 'about' })
    expect(onPick).not.toHaveBeenCalled()
  })

  it('opens the section clicked in the preview', async () => {
    const onPick = vi.fn()
    renderPanel({ onPick })
    const { frame } = await framed()
    fromSite(frame, { type: 'pick', id: 'b2', page: 'about' })
    expect(onPick).toHaveBeenCalledWith('b2', 'about')
  })

  it('says why a draft could not be drawn', async () => {
    renderPanel()
    const { frame } = await framed()
    fromSite(frame, { type: 'refused', message: 'A field is empty.', fields: [{ path: 'hero.title', message: 'Required' }] })
    expect(screen.getByRole('alert').textContent).toContain('hero.title: Required')
  })

  it('frames the other language at its address', async () => {
    const { user } = renderPanel()
    await framed()
    await user.click(screen.getByRole('button', { name: 'Russian' }))
    expect(document.querySelector('iframe')?.getAttribute('src')).toBe(`${SITE}/ru/about/#preview=k1`)
  })

  it('gives the key back when it closes', async () => {
    const { unmount } = renderPanel()
    await framed()
    unmount()
    expect(calls.at(-1)).toMatchObject({ method: 'DELETE', body: { token: 'k1' } })
  })
})

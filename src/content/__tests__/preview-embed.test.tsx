import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import { PREVIEW_CHANNEL } from '@norav/content-schema/preview-protocol'
import PreviewEmbed from '../embed/PreviewEmbed'

/**
 * The site framed beside the CMS: it talks only to the CMS's origin and to its
 * own parent, draws the form's values as they come, and turns a click into
 * the section's id.
 */
const CMS = 'http://localhost:3300'

const draft: Snapshot = {
  version: 0,
  publishedAt: '',
  checksum: '',
  locale: 'en',
  settings: {},
  collections: {},
  pages: [
    { slug: 'home', seo: {}, blocks: [{ id: 'b1', type: 'hero', anchorId: null, content: { title: 'Saved' }, settings: {} }] },
  ],
}

let parent: { postMessage: Mock }
let fetchMock: Mock
let setSnapshots: Mock
let setPreview: Mock

function fromParent(data: unknown, origin = CMS, source: unknown = parent) {
  const event = new MessageEvent('message', { data, origin })
  Object.defineProperty(event, 'source', { value: source })
  act(() => {
    window.dispatchEvent(event)
  })
}

const hello = { channel: PREVIEW_CHANNEL, type: 'hello', labels: { hero: 'Hero' }, editable: true, selected: null, scale: 1 }
/** The key goes in a header: an address is kept in request logs. */
const keySent = (call: number) => {
  const [address, init] = (fetchMock.mock.calls[call] ?? []) as [string, RequestInit]
  expect(address).not.toContain('key-')
  return (init.headers as Record<string, string>).Authorization
}
const lastShown = () => (setSnapshots.mock.calls[setSnapshots.mock.calls.length - 1]?.[0] as Record<string, Snapshot> | undefined)?.en

function mount() {
  return render(
    <MemoryRouter>
      <PreviewEmbed setSnapshots={setSnapshots} setPreview={setPreview} />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  window.location.hash = '#preview=key-1'
  parent = { postMessage: vi.fn() }
  Object.defineProperty(window, 'parent', { configurable: true, value: parent })
  fetchMock = vi.fn(async () => new Response(JSON.stringify(draft), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  setSnapshots = vi.fn()
  setPreview = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  Object.defineProperty(window, 'parent', { configurable: true, value: window })
  window.location.hash = ''
  document.body.innerHTML = ''
})

describe('the framed preview', () => {
  it('says it is ready to the CMS’s origin only, and shows the draft as an ordinary preview until the CMS answers', async () => {
    mount()
    expect(parent.postMessage).toHaveBeenCalledWith({ channel: PREVIEW_CHANNEL, type: 'ready' }, CMS)
    expect(await screen.findByText(/DRAFT PREVIEW/)).toBeTruthy()
    expect(keySent(0)).toBe('Bearer key-1')
    // The badge can come a moment before the draft does.
    await waitFor(() => expect(lastShown()?.pages[0]?.blocks[0]?.content.title).toBe('Saved'))
  })

  it('ignores a message from another origin, from another window, or off its channel', async () => {
    mount()
    await screen.findByText(/DRAFT PREVIEW/)
    fromParent(hello, 'https://elsewhere.example')
    fromParent(hello, CMS, {})
    fromParent({ ...hello, channel: 'other' })
    expect(screen.queryByText(/DRAFT PREVIEW/)).toBeTruthy()
  })

  it('once the CMS answers, drops the badge and draws the form’s values as they are typed', async () => {
    mount()
    await screen.findByText(/DRAFT PREVIEW/)
    fromParent(hello)
    await waitFor(() => expect(screen.queryByText(/DRAFT PREVIEW/)).toBeNull())
    expect(parent.postMessage).toHaveBeenCalledWith({ channel: PREVIEW_CHANNEL, type: 'shown' }, CMS)

    fromParent({ channel: PREVIEW_CHANNEL, type: 'patch', patch: { id: 'b1', content: [{ path: 'title', value: 'Typing' }], settings: [] } })
    await waitFor(() => expect(lastShown()?.pages[0]?.blocks[0]?.content.title).toBe('Typing'))
  })

  it('keeps the typed text on screen until the save behind it is read back, so autosave never shows the old text', async () => {
    mount()
    await screen.findByText(/DRAFT PREVIEW/)
    fromParent(hello)
    fromParent({ channel: PREVIEW_CHANNEL, type: 'patch', patch: { id: 'b1', content: [{ path: 'title', value: 'Typing' }], settings: [] } })
    await waitFor(() => expect(lastShown()?.pages[0]?.blocks[0]?.content.title).toBe('Typing'))

    let answer: (response: Response) => void = () => undefined
    fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => (answer = resolve)))
    const saved = { ...draft, pages: [{ ...draft.pages[0]!, blocks: [{ ...draft.pages[0]!.blocks[0]!, content: { title: 'Read back' } }] }] }
    fromParent({ channel: PREVIEW_CHANNEL, type: 'refresh' })
    fromParent({ channel: PREVIEW_CHANNEL, type: 'patch', patch: null })
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(lastShown()?.pages[0]?.blocks[0]?.content.title).toBe('Typing')

    await act(async () => answer(new Response(JSON.stringify(saved), { status: 200 })))
    await waitFor(() => expect(lastShown()?.pages[0]?.blocks[0]?.content.title).toBe('Read back'))
  })

  it('drops a patch the CMS clears without a save, after a moment', async () => {
    mount()
    await screen.findByText(/DRAFT PREVIEW/)
    fromParent(hello)
    fromParent({ channel: PREVIEW_CHANNEL, type: 'patch', patch: { id: 'b1', content: [{ path: 'title', value: 'Typing' }], settings: [] } })
    await waitFor(() => expect(lastShown()?.pages[0]?.blocks[0]?.content.title).toBe('Typing'))
    fromParent({ channel: PREVIEW_CHANNEL, type: 'patch', patch: null })
    await waitFor(() => expect(lastShown()?.pages[0]?.blocks[0]?.content.title).toBe('Saved'))
  })

  it('reads the draft again after a save, with the new key when the CMS sends one', async () => {
    mount()
    await screen.findByText(/DRAFT PREVIEW/)
    fromParent(hello)
    fromParent({ channel: PREVIEW_CHANNEL, type: 'refresh', token: 'key-2' })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(keySent(1)).toBe('Bearer key-2')
  })

  it('turns a click in a section into its id and page, and keeps links from taking the frame elsewhere', async () => {
    mount()
    await screen.findByText(/DRAFT PREVIEW/)
    fromParent(hello)
    await waitFor(() => expect(screen.queryByText(/DRAFT PREVIEW/)).toBeNull())

    const section = document.createElement('div')
    section.setAttribute('data-block', 'b1')
    section.innerHTML = '<a href="/work">Work</a>'
    const header = document.createElement('a')
    header.href = '/about'
    document.body.append(section, header)

    const inSection = new MouseEvent('click', { bubbles: true, cancelable: true })
    section.querySelector('a')!.dispatchEvent(inSection)
    expect(inSection.defaultPrevented).toBe(true)
    expect(parent.postMessage).toHaveBeenCalledWith({ channel: PREVIEW_CHANNEL, type: 'pick', id: 'b1', page: 'home' }, CMS)

    const outside = new MouseEvent('click', { bubbles: true, cancelable: true })
    header.dispatchEvent(outside)
    expect(outside.defaultPrevented).toBe(true)
  })

  it('sends no form from a draft: the contact form would reach a real inbox', async () => {
    mount()
    await screen.findByText(/DRAFT PREVIEW/)
    fromParent(hello)
    await waitFor(() => expect(screen.queryByText(/DRAFT PREVIEW/)).toBeNull())

    const form = document.createElement('form')
    const handler = vi.fn()
    form.addEventListener('submit', handler)
    document.body.append(form)
    const submit = new Event('submit', { bubbles: true, cancelable: true })
    form.dispatchEvent(submit)
    expect(submit.defaultPrevented).toBe(true)
    expect(handler).not.toHaveBeenCalled()
  })

  it('draws the outlines as much larger as the CMS shrinks the frame, so they keep their size on screen', async () => {
    mount()
    await screen.findByText(/DRAFT PREVIEW/)
    fromParent({ ...hello, selected: 'b1', scale: 0.5 })
    const width = () => [...document.querySelectorAll<HTMLElement>('div[aria-hidden="true"]')].map((mark) => mark.style.outlineOffset)
    await waitFor(() => expect(width()).toEqual(['-2px', '-4px']))
    fromParent({ channel: PREVIEW_CHANNEL, type: 'scale', scale: 0.25 })
    expect(width()).toEqual(['-4px', '-8px'])
    fromParent({ channel: PREVIEW_CHANNEL, type: 'scale', scale: 'huge' })
    expect(width()).toEqual(['-1px', '-2px'])
  })

  it('tells the CMS when the draft is refused', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: 'The draft cannot be rendered yet.', fields: [] } }), { status: 422 }),
    )
    mount()
    await waitFor(() =>
      expect(parent.postMessage).toHaveBeenCalledWith(
        { channel: PREVIEW_CHANNEL, type: 'refused', message: 'The draft cannot be rendered yet.', fields: [] },
        CMS,
      ),
    )
  })
})

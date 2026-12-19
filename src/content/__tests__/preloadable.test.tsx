import { Suspense } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { preloadable } from '../preloadable'

const Greeting = ({ name }: { name: string }) => <p>Hello, {name}</p>

const inSuspense = (element: React.ReactNode) => <Suspense fallback={<p>Loading</p>}>{element}</Suspense>

describe('preloadable', () => {
  it('draws a preloaded chunk on its first render, with no fallback in between', async () => {
    const Section = preloadable(() => Promise.resolve({ default: Greeting }))
    await Section.preload()
    render(inSuspense(<Section name="reader" />))
    expect(screen.getByText('Hello, reader')).toBeInTheDocument()
    expect(screen.queryByText('Loading')).toBeNull()
  })

  it('waits for a chunk nobody fetched ahead, as lazy does', async () => {
    const Section = preloadable(() => Promise.resolve({ default: Greeting }))
    render(inSuspense(<Section name="reader" />))
    expect(screen.getByText('Loading')).toBeInTheDocument()
    expect(await screen.findByText('Hello, reader')).toBeInTheDocument()
  })

  it('fetches once however often it is asked, and asks again after a failure', async () => {
    const factory = vi
      .fn<() => Promise<{ default: typeof Greeting }>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ default: Greeting })
    const Section = preloadable(factory)
    await expect(Section.preload()).rejects.toThrow('offline')
    expect(Section.preload()).toBe(Section.preload())
    await Section.preload()
    expect(factory).toHaveBeenCalledTimes(2)
  })
})

describe('a section whose chunk is gone, in a tab older than the deploy', () => {
  const gone = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'))
  const reload = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('location', { ...window.location, reload })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    window.history.replaceState({ idx: 3 }, '')
  })
  afterEach(() => {
    reload.mockClear()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const drawPage = async () => {
    const [First, Second] = [preloadable(gone), preloadable(gone)]
    const page = render(
      <>
        <p>The menu</p>
        {inSuspense(<First />)}
        {inSuspense(<Second />)}
      </>,
    )
    await act(async () => {})
    return page
  }

  it('asks the server for the page once, and leaves the rest of it standing meanwhile', async () => {
    await drawPage()
    expect(reload).toHaveBeenCalledTimes(1)
    expect(screen.getByText('The menu')).toBeInTheDocument()
    expect(window.history.state).toMatchObject({ idx: 3 })
  })

  it("doesn't ask again when the page it got back can't load the chunk either", async () => {
    const before = await drawPage()
    before.unmount()
    await drawPage()
    expect(reload).toHaveBeenCalledTimes(1)
    expect(screen.getByText('The menu')).toBeInTheDocument()
  })

  it('asks for the next address the reader goes to', async () => {
    const before = await drawPage()
    before.unmount()
    window.history.pushState({ idx: 4 }, '')
    await drawPage()
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('only forgets a chunk that fails while it is fetched ahead', async () => {
    await expect(preloadable(gone).preload()).rejects.toThrow('Failed to fetch')
    expect(reload).not.toHaveBeenCalled()
  })
})

import { Suspense } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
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

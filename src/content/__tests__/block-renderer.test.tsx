import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { BlockRenderer } from '../BlockRenderer'

const block = (type: string, content = {}) => ({ id: type, type, anchorId: type, content, settings: {} })
const pages = [
  { slug: 'work', blocks: ['intro', 'broken', 'contact'].map((type) => block(type)) },
  { slug: 'about', blocks: ['breaks_later', 'contact'].map((type) => block(type)) },
  { slug: 'site', blocks: ['broken', 'contact'].map((type) => block(type)) },
]
const content = vi.hoisted(() => ({ current: {} as { isPreview: boolean; snapshot: { pages: unknown[] } } }))
vi.mock('../ContentProvider', () => ({ useContent: () => content.current }))
/** What the CMS sends: a newer publish, or the next keystroke in a preview. */
const publish = (next: unknown[]) => void (content.current = { isPreview: false, snapshot: { pages: next } })

vi.mock('../blocks', async () => {
  const { useState } = await import('react')
  type Lists = { blocks: { content: { items?: string[] } }[] }
  const items = () => (content.current.snapshot.pages[0] as Lists).blocks[0]!.content.items
  const Broken = (): never => {
    throw new Error('a section with a bug')
  }
  function BreaksLater() {
    const [broken, setBroken] = useState(false)
    return broken ? <Broken /> : <button onClick={() => setBroken(true)}>Break</button>
  }
  return {
    BLOCK_COMPONENTS: {
      intro: () => <h1>Four projects</h1>,
      broken: Broken,
      breaks_later: BreaksLater,
      list: () => <p>{items()!.join(', ')}</p>,
      contact: () => <p>Write to me</p>,
    },
  }
})

describe('a section that throws', () => {
  const logged = vi.spyOn(console, 'error')
  beforeEach(() => {
    logged.mockImplementation(() => {})
    publish(pages)
  })
  afterEach(() => logged.mockReset())

  it('leaves the page alone, and the sections above and below it standing', () => {
    render(<BlockRenderer slug="work" />)
    expect(screen.getByRole('heading', { name: 'Four projects' })).toBeInTheDocument()
    expect(screen.getByText('Write to me')).toBeInTheDocument()
    expect(document.querySelector('[data-section=broken]')).toBeEmptyDOMElement()
  })

  it('leaves the rest of the footer standing too', () => {
    render(<BlockRenderer slug="site" />)
    expect(screen.getByText('Write to me')).toBeInTheDocument()
  })

  it('goes alone when it breaks while the reader uses it', () => {
    render(<BlockRenderer slug="about" />)
    fireEvent.click(screen.getByRole('button', { name: 'Break' }))
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText('Write to me')).toBeInTheDocument()
  })

  it('comes back when its content is put right, and waits until then', () => {
    const halfTyped = { slug: 'lists', blocks: [block('list')] }
    publish([halfTyped])
    const page = render(<BlockRenderer slug="lists" />)
    const reports = logged.mock.calls.length
    page.rerender(<BlockRenderer slug="lists" />)
    expect(logged.mock.calls.length).toBe(reports)

    publish([{ slug: 'lists', blocks: [block('list', { items: ['one', 'two'] })] }])
    page.rerender(<BlockRenderer slug="lists" />)
    expect(screen.getByText('one, two')).toBeInTheDocument()
  })

  it('is still reported in the console, with the error that broke it', () => {
    render(<BlockRenderer slug="work" />)
    const reported = logged.mock.calls.flat().map((each) => (each instanceof Error ? each.message : String(each)))
    expect(reported.join('\n')).toContain('a section with a bug')
  })
})

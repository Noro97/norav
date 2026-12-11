import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WorkIndex } from '../WorkIndex'

const useBlock = vi.hoisted(() => vi.fn())
const useContent = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock, useContent }))

const demo = (slug: string, title: string) => ({
  slug,
  seo: {},
  blocks: [{ id: slug, type: 'logistics', anchorId: null, content: { title, description: `${title} demo.` }, settings: {} }],
})

const study = (slug: string, title: string, diagram: string) => ({
  slug,
  seo: {},
  blocks: [
    { id: `${slug}-top`, type: 'proof', anchorId: null, content: { title, description: `${title} case study.` }, settings: {} },
    { id: `${slug}-how`, type: 'case_study', anchorId: null, content: { title: 'How it works', diagram }, settings: {} },
  ],
})

const list = (pages: string[]) => ({
  anchorId: 'demos',
  settings: {},
  content: {
    sectionLabel: 'Live demos',
    title: 'Four demos you can run in the browser.',
    intro: '',
    cardLabel: 'Demo',
    ctaLabel: 'Open the demo',
    items: pages.map((page) => ({ page })),
  },
})

const renderList = (first?: boolean) =>
  render(
    <MemoryRouter>
      <WorkIndex blockId="demos" first={first} />
    </MemoryRouter>,
  )

describe('WorkIndex', () => {
  beforeEach(() => {
    useContent.mockReturnValue({
      locale: 'en',
      snapshot: { pages: [demo('demos/nexusroute', 'NexusRoute'), demo('demos/omnigrid', 'OmniGrid')] },
    })
  })

  it('links each card to its page, and only to published ones', () => {
    useBlock.mockReturnValue(list(['demos/nexusroute', 'work/nova-prism', 'demos/omnigrid']))
    renderList()
    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/demos/nexusroute', '/demos/omnigrid'])
    expect(screen.getByText('OmniGrid demo.')).toBeInTheDocument()
  })

  it('titles the page when it opens one, and a section when it does not', () => {
    useBlock.mockReturnValue(list(['demos/nexusroute']))
    const { unmount } = renderList(true)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Four demos')
    unmount()
    renderList(false)
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Four demos')
  })

  it("draws a case study's diagram small in its row, in the HTML, and adds no words", () => {
    useContent.mockReturnValue({
      locale: 'en',
      snapshot: {
        pages: [
          study('work/norav', 'norav.dev', 'publish-pipeline'),
          study('work/proof', 'Proof App', 'judging-queue'),
          study('work/later', 'Later', 'drawn-next-year'),
        ],
      },
    })
    useBlock.mockReturnValue(list(['work/norav', 'work/proof', 'work/later']))
    const { container } = renderList()
    const rows = screen.getAllByRole('listitem')
    expect(rows.map((row) => row.querySelector('svg[data-schematic]')?.getAttribute('data-schematic') ?? null)).toEqual([
      'publish-pipeline',
      'judging-queue',
      null,
    ])
    // The row a diagram the site can't draw yet is exactly as it was: no empty box.
    expect(rows[2]!.querySelector('[data-work-picture]')).toBeNull()
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['norav.dev', 'Proof App', 'Later'])
    expect(container.querySelector('svg text')).toBeNull()
  })

  it("shows a demo's first frame in its row, in the HTML, and no clip until someone points at it", () => {
    useBlock.mockReturnValue(list(['demos/nexusroute', 'demos/omnigrid']))
    const { container } = renderList()
    const posters = screen.getAllByRole('listitem').map((row) => row.querySelector('[data-work-picture] img'))
    expect(posters.map((poster) => poster?.getAttribute('src'))).toEqual([
      '/assets/work/nexusroute-v1.webp',
      '/assets/work/omnigrid-v1.webp',
    ])
    for (const poster of posters) {
      // The title names the link, so the picture says nothing to a screen reader.
      expect(poster).toHaveAttribute('alt', '')
      expect(poster).toHaveAttribute('width', '640')
      expect(poster).toHaveAttribute('height', '400')
      expect(poster).toHaveAttribute('loading', 'lazy')
    }
    expect(container.querySelector('video')).toBeNull()
  })

  describe('with a mouse', () => {
    beforeEach(() => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: !query.includes('reduced-motion'),
        addEventListener() {},
        removeEventListener() {},
      }))
      vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
      vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    })
    afterEach(() => {
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    })

    it('plays the demo while the pointer is on its row, WebM first and MP4 where WebM will not play', () => {
      useBlock.mockReturnValue(list(['demos/nexusroute']))
      const { container } = renderList()
      fireEvent.pointerEnter(screen.getByRole('listitem'), { pointerType: 'mouse' })
      const sources = [...container.querySelectorAll('video source')].map((source) => [
        source.getAttribute('src'),
        source.getAttribute('type'),
      ])
      expect(sources).toEqual([
        ['/assets/work/nexusroute-v1.webm', 'video/webm'],
        ['/assets/work/nexusroute-v1.mp4', 'video/mp4'],
      ])
      expect(container.querySelector('video')).toHaveAttribute('aria-hidden', 'true')
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
    })
  })

  it('hides when none of its pages is published', () => {
    useBlock.mockReturnValue(list(['work/nova-prism', 'work/norav']))
    const { container } = renderList()
    expect(container).toBeEmptyDOMElement()
  })
})

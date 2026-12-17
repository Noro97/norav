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
      '/assets/work/nexusroute-v2.webp',
      '/assets/work/omnigrid-v2.webp',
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
        ['/assets/work/nexusroute-v2.webm', 'video/webm'],
        ['/assets/work/nexusroute-v2.mp4', 'video/mp4'],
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

  describe('as cards (S28)', () => {
    const LANDING = '/assets/case-studies/nova-prism/landing-v1.webp'
    const withFigures = (slug: string, title: string, diagram: string, figures: unknown[]) => {
      const page = study(slug, title, diagram)
      const [top, how] = page.blocks
      return { ...page, blocks: [top!, { ...how!, content: { ...how!.content, figures } }] }
    }
    const cards = (items: Record<string, unknown>[], extra: Record<string, unknown> = {}) => ({
      anchorId: 'case-studies',
      settings: { layout: 'cards' },
      content: {
        sectionLabel: 'Case studies',
        title: 'Products I built, end to end.',
        intro: '',
        cardLabel: 'Case study',
        ctaLabel: 'Read the case study',
        items,
        ...extra,
      },
    })

    beforeEach(() => {
      useContent.mockReturnValue({
        locale: 'en',
        snapshot: {
          pages: [
            study('work/proof', 'Proof App', 'judging-queue'),
            withFigures('work/nova-prism', 'Nova Prism', 'api-contract', [{ image: LANDING, alt: 'The landing page' }]),
            study('work/later', 'Later', 'drawn-next-year'),
          ],
        },
      })
    })

    it('draws rows for a list saved before the setting, or with a layout the site does not know', () => {
      for (const settings of [{}, { layout: 'carousel' }]) {
        useBlock.mockReturnValue({ ...list(['work/proof']), settings })
        const { container, unmount } = renderList()
        expect(container.querySelector('ul')).toHaveAttribute('data-layout', 'rows')
        unmount()
      }
    })

    it('puts the pictures on the side the CMS chose: the left by default, the right, or each in turn (owner, 2026-12-17)', () => {
      const shot = [{ image: LANDING, alt: 'A screen' }]
      useContent.mockReturnValue({
        locale: 'en',
        snapshot: {
          pages: [
            withFigures('work/a', 'A', 'api-contract', shot),
            study('work/proof', 'Proof App', 'judging-queue'),
            withFigures('work/b', 'B', 'api-contract', shot),
            withFigures('work/c', 'C', 'api-contract', shot),
          ],
        },
      })
      const items = [{ page: 'work/a' }, { page: 'work/proof' }, { page: 'work/b' }, { page: 'work/c' }]
      // The diagram card spans the column, so it has no side and `alternate` passes over it.
      for (const [pictureSide, sides] of [
        [undefined, ['left', null, 'left', 'left']],
        ['right', ['right', null, 'right', 'right']],
        ['alternate', ['left', null, 'right', 'left']],
        ['sideways', ['left', null, 'left', 'left']],
      ] as const) {
        const block = cards(items)
        useBlock.mockReturnValue({ ...block, settings: { ...block.settings, pictureSide } })
        const { container, unmount } = renderList()
        expect([...container.querySelectorAll('[data-layout="cards"] > li')].map((li) => li.getAttribute('data-picture-side'))).toEqual(sides)
        unmount()
      }
    })

    it("leads each card with its page's first figure, at the file's own ratio, in the HTML", () => {
      useBlock.mockReturnValue(cards([{ page: 'work/nova-prism' }]))
      const { container } = renderList()
      expect(container.querySelector('ul')).toHaveAttribute('data-layout', 'cards')
      const shot = container.querySelector('[data-work-band] img')!
      expect(shot).toHaveAttribute('src', LANDING)
      // The title names the link; the figure is described on the case study itself.
      expect(shot).toHaveAttribute('alt', '')
      expect(shot).toHaveAttribute('width', '1600')
      expect(shot).toHaveAttribute('height', '889')
      expect(shot).toHaveAttribute('loading', 'lazy')
      expect(container.querySelector<HTMLElement>('[data-work-band]')!.style.aspectRatio).toBe('1600 / 889')
    })

    it("loads the first card's picture at once when the list opens the page, and the rest when they come near", () => {
      useBlock.mockReturnValue(
        cards([{ page: 'work/nova-prism' }, { page: 'work/proof', image: 'https://store.test/card.webp', width: 1200, height: 800 }]),
      )
      const { container } = renderList(true)
      const [lead, next] = container.querySelectorAll('[data-work-band] img')
      expect(lead).toHaveAttribute('loading', 'eager')
      expect(lead).toHaveAttribute('fetchpriority', 'high')
      expect(next).toHaveAttribute('loading', 'lazy')
      expect(next).not.toHaveAttribute('fetchpriority')
    })

    it("shows the picture the list names, at the size publish gave it", () => {
      useBlock.mockReturnValue(cards([{ page: 'work/nova-prism', image: 'https://store.test/card.webp', width: 1200, height: 800 }]))
      const { container } = renderList()
      const shot = container.querySelector('[data-work-band] img')!
      expect(shot).toHaveAttribute('src', 'https://store.test/card.webp')
      expect(shot).toHaveAttribute('width', '1200')
    })

    it('crops a wide picture round its focal point, and leaves the centre where there is none', () => {
      useBlock.mockReturnValue(
        cards([
          { page: 'work/nova-prism', image: 'https://store.test/a.webp', imageFocus: '30% 20%', width: 1200, height: 800 },
          { page: 'work/proof', image: 'https://store.test/b.webp', width: 1200, height: 800 },
        ]),
      )
      const { container } = renderList()
      const [focused, plain] = container.querySelectorAll<HTMLImageElement>('[data-work-band] img')
      expect(focused!.style.objectPosition).toBe('30% 20%')
      expect(plain!.style.objectPosition).toBe('')
    })

    it('does not crop a picture that sits whole in its band, so a focal point has nothing to move', () => {
      useBlock.mockReturnValue(
        cards([{ page: 'work/nova-prism', image: 'https://store.test/tall.webp', imageFocus: '30% 20%', width: 800, height: 1200 }]),
      )
      const { container } = renderList()
      const shot = container.querySelector<HTMLImageElement>('[data-work-band] img')!
      expect(shot).toHaveClass('object-contain')
      expect(shot.style.objectPosition).toBe('')
    })

    it('draws the diagram, with its words, for a case study with no screenshot, and the narrow drawing for a phone', () => {
      useBlock.mockReturnValue(cards([{ page: 'work/proof' }]))
      const { container } = renderList()
      const band = container.querySelector('[data-work-band]')!
      const wide = band.querySelector('svg[data-drawing="judging-queue"][data-layout="wide"]')
      expect(wide).toHaveAttribute('data-schematic', 'judging-queue')
      expect(wide).toHaveAttribute('aria-hidden', 'true')
      expect(wide?.textContent).toContain('Before')
      // A phone reads the same words, one step under another.
      const narrow = band.querySelector('svg[data-drawing="judging-queue"][data-layout="narrow"]')
      expect(narrow).toHaveAttribute('aria-hidden', 'true')
      expect(narrow?.textContent).toContain('Before')
      expect(band.querySelector('svg[data-schematic]:not([data-drawing])')).toBeNull()
      expect(band.querySelector('button')).toBeNull()
    })

    it('names each link by its title alone, and adds no words: no eyebrow, no label on a card', () => {
      useBlock.mockReturnValue(cards([{ page: 'work/proof' }, { page: 'work/nova-prism' }, { page: 'work/later' }]))
      renderList()
      expect(screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
        ['Proof App', '/work/proof'],
        ['Nova Prism', '/work/nova-prism'],
        ['Later', '/work/later'],
      ])
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Products I built, end to end.')
      expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Proof App', 'Nova Prism', 'Later'])
      expect(screen.queryByText('Case studies')).toBeNull()
      expect(screen.queryByText('Case study')).toBeNull()
      expect(screen.getAllByText('Read the case study')[0]!.closest('[aria-hidden]')).not.toBeNull()
    })

    it('leaves a card whose page has no picture and no diagram it can draw without an empty band', () => {
      useBlock.mockReturnValue(cards([{ page: 'work/later' }]))
      const { container } = renderList()
      expect(container.querySelector('[data-work-band]')).toBeNull()
      expect(screen.getByRole('link')).toHaveTextContent('Later')
    })
  })

  describe('as tiles (S30)', () => {
    const tiles = (pages: string[]) => ({ ...list(pages), settings: { layout: 'tiles' } })

    beforeEach(() => {
      useContent.mockReturnValue({
        locale: 'en',
        snapshot: {
          pages: [
            demo('demos/nexusroute', 'NexusRoute'),
            demo('demos/omnigrid', 'OmniGrid'),
            study('work/proof', 'Proof App', 'judging-queue'),
            study('work/later', 'Later', 'drawn-next-year'),
          ],
        },
      })
    })

    it("shows each demo's first frame in its tile, in the HTML, lazily, with no clip until someone points at it", () => {
      useBlock.mockReturnValue(tiles(['demos/nexusroute', 'demos/omnigrid']))
      const { container } = renderList()
      expect(container.querySelector('ul')).toHaveAttribute('data-layout', 'tiles')
      const posters = screen.getAllByRole('listitem').map((tile) => tile.querySelector('[data-work-band] img'))
      expect(posters.map((poster) => poster?.getAttribute('src'))).toEqual([
        '/assets/work/nexusroute-v2.webp',
        '/assets/work/omnigrid-v2.webp',
      ])
      for (const poster of posters) {
        expect(poster).toHaveAttribute('alt', '')
        expect(poster).toHaveAttribute('width', '640')
        expect(poster).toHaveAttribute('height', '400')
        expect(poster).toHaveAttribute('loading', 'lazy')
      }
      expect(container.querySelector('video')).toBeNull()
    })

    it('crops a tile’s picture round its focal point', () => {
      useBlock.mockReturnValue({
        ...tiles(['work/proof', 'work/later']),
        content: {
          ...tiles([]).content,
          items: [
            { page: 'work/proof', image: 'https://store.test/a.webp', imageFocus: '10% 90%' },
            { page: 'work/later', image: 'https://store.test/b.webp' },
          ],
        },
      })
      const { container } = renderList()
      expect([...container.querySelectorAll<HTMLImageElement>('[data-work-band] img')].map((img) => img.style.objectPosition)).toEqual(['10% 90%', ''])
    })

    it('names each link by its title alone under the section heading, with no eyebrow and no label on a tile', () => {
      useBlock.mockReturnValue(tiles(['demos/nexusroute', 'demos/omnigrid']))
      renderList()
      expect(screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
        ['NexusRoute', '/demos/nexusroute'],
        ['OmniGrid', '/demos/omnigrid'],
      ])
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Four demos you can run in the browser.')
      expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['NexusRoute', 'OmniGrid'])
      expect(screen.queryByText('Live demos')).toBeNull()
      expect(screen.queryByText('Demo')).toBeNull()
      expect(screen.getByText('NexusRoute demo.')).toBeInTheDocument()
      expect(screen.getAllByText('Open the demo')[0]!.closest('[aria-hidden]')).not.toBeNull()
    })

    it('titles the page when it opens one', () => {
      useBlock.mockReturnValue(tiles(['demos/nexusroute']))
      renderList(true)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Four demos')
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('NexusRoute')
    })

    it("draws a case study's schematic in its tile, and no band for a page with nothing to show", () => {
      useBlock.mockReturnValue(tiles(['work/proof', 'work/later']))
      renderList()
      const [proof, later] = screen.getAllByRole('listitem')
      expect(proof!.querySelector('[data-work-band] svg[data-schematic="judging-queue"]')).not.toBeNull()
      expect(later!.querySelector('[data-work-band]')).toBeNull()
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

      it('plays the demo while the pointer is on its tile', () => {
        useBlock.mockReturnValue(tiles(['demos/nexusroute']))
        const { container } = renderList()
        fireEvent.pointerEnter(screen.getByRole('listitem'), { pointerType: 'mouse' })
        expect(container.querySelector('[data-work-band] video source')).toHaveAttribute('src', '/assets/work/nexusroute-v2.webm')
        expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
      })
    })
  })

  describe('the line under the list (S29)', () => {
    const withLine = (layout: string, line: Record<string, unknown>) => {
      const base = list(['demos/nexusroute'])
      useBlock.mockReturnValue({ ...base, settings: { layout }, content: { ...base.content, ...line } })
    }

    it.each(['rows', 'cards', 'tiles'])('links elsewhere after the last page, drawn as %s', (layout) => {
      withLine(layout, { linkLabel: 'Four demos you can run in the browser', linkHref: '/work' })
      renderList()
      const links = screen.getAllByRole('link')
      const line = links[links.length - 1]!
      expect(line).toHaveAccessibleName('Four demos you can run in the browser')
      expect(line).toHaveAttribute('href', '/work')
      expect(screen.getByRole('list').contains(line)).toBe(false)
    })

    it.each([
      ['no words', { linkHref: '/work' }],
      ['no link', { linkLabel: 'Four demos you can run in the browser' }],
      ['a cleared link', { linkLabel: 'Four demos you can run in the browser', linkHref: '' }],
    ])('draws no line for %s, as every list before 0053', (_name, line) => {
      withLine('cards', line)
      renderList()
      expect(screen.getAllByRole('link')).toHaveLength(1)
    })
  })
})

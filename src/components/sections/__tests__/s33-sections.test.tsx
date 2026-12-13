import { render, screen, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BentoGrid } from '../s33/BentoGrid'
import { Capabilities } from '../s33/Capabilities'
import { CompareTable } from '../s33/CompareTable'
import { CtaBanner } from '../s33/CtaBanner'
import { Gallery } from '../s33/Gallery'
import { Metrics } from '../s33/Metrics'
import { Process } from '../s33/Process'
import { ProjectsIntro } from '../s33/ProjectsIntro'
import { TechMarquee } from '../s33/TechMarquee'
import { ToolStack } from '../s33/ToolStack'

const useBlock = vi.hoisted(() => vi.fn())
const locale = vi.hoisted(() => ({ current: 'en' }))
const page = (slug: string) => ({ slug, seo: {}, blocks: [{ id: slug, type: 'x', anchorId: null, content: {}, settings: {} }] })
vi.mock('@/content/ContentProvider', () => ({
  useBlock,
  useContent: () => ({
    snapshot: { pages: [page(''), page('work'), page('contact'), page('work/proof')] },
    locale: locale.current,
    isPreview: false,
  }),
  useAnchorPages: () => new Map(),
}))

function show(ui: ReactElement, content: object, settings: object = {}) {
  useBlock.mockReturnValue({ content, settings, anchorId: null })
  return render(<MemoryRouter>{ui}</MemoryRouter>)
}

afterEach(() => {
  useBlock.mockReset()
  locale.current = 'en'
})

describe('the S33 sections', () => {
  it.each([
    ['CtaBanner', CtaBanner],
    ['Metrics', Metrics],
    ['TechMarquee', TechMarquee],
    ['Capabilities', Capabilities],
    ['Process', Process],
    ['CompareTable', CompareTable],
    ['ToolStack', ToolStack],
    ['Gallery', Gallery],
    ['BentoGrid', BentoGrid],
    ['ProjectsIntro', ProjectsIntro],
  ])('%s draws nothing when the snapshot has no such block', (_name, Section) => {
    useBlock.mockReturnValue(undefined)
    const { container } = render(
      <MemoryRouter>
        <Section blockId="missing" />
      </MemoryRouter>,
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe('CtaBanner', () => {
  const content = { backdrop: 'Hello', title: 'Hiring?', body: 'Write a line.', primaryLabel: 'Get in touch', secondaryLabel: 'The CV' }

  it("links its buttons in the page's language, from settings every language shares", () => {
    locale.current = 'ru'
    show(<CtaBanner blockId="b" />, content, { primaryHref: '/contact', secondaryHref: '/cv', tone: 'coral' })
    expect(screen.getByRole('heading', { level: 2, name: 'Hiring?' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Get in touch' })).toHaveAttribute('href', '/ru/contact')
    expect(screen.getByRole('link', { name: 'The CV' })).toHaveAttribute('href', '/cv')
  })

  it('leaves out the second button without its label, and hides the backdrop word from a screen reader', () => {
    const { container } = show(<CtaBanner blockId="b" first />, { ...content, secondaryLabel: '' }, { primaryHref: '/contact', secondaryHref: '/cv', tone: 'raised' })
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(container.querySelector('.cta-backdrop')).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('Metrics', () => {
  it('pairs each value with its label, and draws a source only where there is one', () => {
    const { container } = show(<Metrics blockId="b" />, {
      title: 'In numbers.',
      intro: '',
      items: [
        { value: '40+', label: 'Postgres tables', source: 'Proof App' },
        { value: '16', label: 'Background jobs', source: '' },
      ],
    })
    expect(screen.getByRole('heading', { level: 2, name: 'In numbers.' })).toBeInTheDocument()
    expect(container.querySelectorAll('dt')).toHaveLength(2)
    expect(screen.getByText('40+')).toBeInTheDocument()
    expect(screen.getByText('Proof App')).toBeInTheDocument()
    expect(container.querySelectorAll('dd')).toHaveLength(3)
  })
})

describe('TechMarquee', () => {
  const names = (count: number) => Array.from({ length: count }, (_, index) => ({ name: `Tool ${index}` }))

  it('runs one row under eight names, and hides the copy that closes the loop', () => {
    const { container } = show(<TechMarquee blockId="b" />, { label: 'Tools', items: names(5) })
    expect(screen.getByRole('region', { name: 'Tools' })).toBeInTheDocument()
    expect(container.querySelectorAll('.marquee')).toHaveLength(1)
    expect(container.querySelector('.marquee-copy')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getAllByText('Tool 0')).toHaveLength(2)
  })

  it('splits into two rows, the second running the other way, from eight names', () => {
    const { container } = show(<TechMarquee blockId="b" />, { label: 'Tools', items: names(9) })
    expect(container.querySelectorAll('.marquee')).toHaveLength(2)
    expect(container.querySelectorAll('.marquee--reverse')).toHaveLength(1)
  })
})

describe('Capabilities', () => {
  it('draws a card per kind of work, with its proof when given, headed under the section', () => {
    show(<Capabilities blockId="b" />, {
      title: 'What I do.',
      intro: '',
      cards: [
        { icon: 'layers', title: 'Design systems', body: 'Libraries many teams build on.', proof: '200+ components' },
        { icon: 'server', title: 'Backends', body: 'Schemas and queues.', proof: '' },
      ],
    })
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('heading', { level: 3, name: 'Design systems' })).toBeInTheDocument()
    expect(screen.getByText('200+ components')).toBeInTheDocument()
  })
})

describe('Process', () => {
  it('numbers the steps in order and gives the track their count', () => {
    show(<Process blockId="b" />, {
      title: 'Five steps.',
      intro: '',
      steps: [
        { title: 'Backup', body: 'A copy first.' },
        { title: 'Release', body: '' },
      ],
    })
    const list = screen.getByRole('list')
    expect(list.style.getPropertyValue('--steps')).toBe('2')
    const steps = within(list).getAllByRole('listitem')
    expect(steps[0]).toHaveTextContent('1Backup')
    expect(steps[1]).toHaveTextContent('2Release')
    expect(list).toHaveClass('process--row')
  })

  it('keeps more than five steps in a column, with its steps headed in place of a missing title', () => {
    const steps = Array.from({ length: 6 }, (_, index) => ({ title: `Step ${index}`, body: '' }))
    show(<Process blockId="b" />, { title: '', intro: '', steps })
    expect(screen.getByRole('list')).not.toHaveClass('process--row')
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(6)
  })
})

describe('CompareTable', () => {
  it('is a real table, its answers spoken as words', () => {
    show(<CompareTable blockId="b" />, {
      title: 'Two deployables.',
      intro: '',
      columnA: 'Site',
      columnB: 'CMS',
      yes: 'Yes',
      no: 'No',
      rows: [{ label: 'Vite and React 19', a: true, b: false }],
    })
    expect(screen.getByRole('columnheader', { name: 'Site' })).toBeInTheDocument()
    const row = screen.getByRole('row', { name: /Vite and React 19/ })
    expect(within(row).getByRole('rowheader')).toHaveTextContent('Vite and React 19')
    expect(within(row).getByText('Yes')).toHaveClass('sr-only')
    expect(within(row).getByText('No')).toHaveClass('sr-only')
  })
})

describe('ToolStack', () => {
  it("names each tool, its mark hidden from a screen reader", () => {
    show(<ToolStack blockId="b" />, { title: 'Built with.', intro: '', tools: [{ mark: 'Pg', name: 'PostgreSQL', note: '40+ tables' }] })
    expect(screen.getByText('PostgreSQL')).toBeInTheDocument()
    expect(screen.getByText('Pg')).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('Gallery', () => {
  const images = [
    { image: '/a.png', alt: 'The trading screen', caption: 'Trading', href: '/work/proof' },
    { image: '/b.png', alt: 'The budget screen', caption: '', href: '' },
  ]

  it('scrolls a strip a keyboard can reach, a linked picture opening its page', () => {
    show(<Gallery blockId="b" />, { title: 'Screens.', intro: '', images }, { layout: 'strip' })
    const strip = screen.getByRole('list', { name: 'Screens.' })
    expect(strip).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('link', { name: /The trading screen/ })).toHaveAttribute('href', '/work/proof')
    expect(screen.getByRole('img', { name: 'The budget screen' }).closest('figure')).not.toBeNull()
  })

  const many = (count: number) =>
    Array.from({ length: count }, (_, index) => ({ image: `/${index}.png`, alt: `Screen ${index}`, caption: '', href: '' }))
  const firstClass = () => screen.getAllByRole('listitem')[0]?.className ?? ''

  it('makes the first picture of a mosaic a large square only when four others fill beside it', () => {
    show(<Gallery blockId="b" />, { title: '', intro: '', images: many(5) }, { layout: 'mosaic' })
    expect(screen.queryByRole('heading')).toBeNull()
    expect(firstClass()).toContain('lg:row-span-2')
  })

  it('pairs a short mosaic up, the first picture across the row when the count is odd', () => {
    const { unmount } = show(<Gallery blockId="b" />, { title: '', intro: '', images: many(3) }, { layout: 'mosaic' })
    expect(firstClass()).toContain('col-span-2')
    expect(firstClass()).not.toContain('row-span-2')
    unmount()
    show(<Gallery blockId="b" />, { title: '', intro: '', images: many(2) }, { layout: 'mosaic' })
    expect(firstClass()).not.toContain('col-span-2')
  })
})

describe('BentoGrid', () => {
  it('makes a tile with a link one link, and gives a live tile the dot', () => {
    const { container } = show(<BentoGrid blockId="b" />, {
      title: 'At a glance.',
      intro: '',
      tiles: [
        { size: 'large', value: '8+', title: 'Years of TypeScript', body: '', image: '', href: '', live: false },
        { size: 'wide', value: '', title: 'Open to roles', body: 'Remote.', image: '', href: '/contact', live: true },
      ],
    })
    expect(screen.getByText('8+')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open to roles' })).toHaveAttribute('href', '/contact')
    expect(screen.getByRole('heading', { level: 3, name: 'Open to roles' })).toBeInTheDocument()
    expect(container.querySelectorAll('.animate-ping, .motion-safe\\:animate-ping')).toHaveLength(1)
  })
})

describe('ProjectsIntro', () => {
  it('opens the page with the H1 and loads its picture at once', () => {
    show(
      <ProjectsIntro blockId="b" first />,
      { title: 'Three products.', body: 'Built end to end.', imageAlt: 'The trading screen', linkLabel: 'The demos' },
      { image: '/shot.png', linkHref: '/work' },
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Three products.' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'The trading screen' })).toHaveAttribute('loading', 'eager')
    expect(screen.getByRole('link', { name: 'The demos' })).toHaveAttribute('href', '/work')
  })

  it('draws no picture and no link when they are left empty', () => {
    show(<ProjectsIntro blockId="b" />, { title: 'Three products.', body: '', imageAlt: '', linkLabel: '' }, { image: '', linkHref: '/work' })
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })
})

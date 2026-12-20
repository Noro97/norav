import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
  const items = [{ name: 'Vite' }, { name: 'Next.js' }, { name: 'Docker' }]

  it('names the ribbon and reads each tool once to a screen reader', () => {
    const { container } = show(<TechMarquee blockId="b" />, { label: 'Tools', items })
    const region = screen.getByRole('region', { name: 'Tools' })
    expect(within(region).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Vite', 'Next.js', 'Docker'])
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(region).toHaveAttribute('tabindex', '0')
  })

  it('sets the names along the wave, over and over, so a short list still fills it', () => {
    const { container } = show(<TechMarquee blockId="b" />, { label: 'Tools', items })
    const along = container.querySelector('textPath')!
    expect(along).toHaveAttribute('href', `#${container.querySelector('path')!.id}`)
    expect(along.textContent!.split('VITE').length - 1).toBeGreaterThan(10)
    expect(along.textContent!.replace(/\u00a0/g, '')).toMatch(/^(VITE✦NEXT\.JS✦DOCKER✦)+$/)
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

  it('shows the drawing a card names, as decoration and with no number, and none for a name without one', () => {
    const { container } = show(<Capabilities blockId="b" />, {
      title: 'What I do.',
      intro: '',
      cards: [
        { icon: 'layers', title: 'Design systems', body: 'Libraries many teams build on.', proof: '' },
        { icon: 'server', title: 'Backends', body: 'Schemas and queues.', proof: '' },
      ],
    })
    const [drawn, plain] = screen.getAllByRole('listitem')
    expect(drawn?.querySelector('img')).toHaveAttribute('src', '/assets/capabilities/layers-v1.webp')
    expect(drawn?.querySelector('img')).toHaveAttribute('alt', '')
    expect(plain).toBeDefined()
    expect(plain?.querySelector('img')).toBeNull()
    expect(container).not.toHaveTextContent(/0[12]/)
  })

  it('gives the words the whole card when there is no drawing beside them', () => {
    show(<Capabilities blockId="b" />, {
      title: 'What I do.',
      intro: '',
      cards: ['layers', 'server'].map((icon) => ({ icon, title: icon, body: `${icon} line`, proof: `${icon} proof` })),
    })
    const [drawn, plain] = screen.getAllByRole('listitem').map((card) => [...card.querySelectorAll('h3, p')])
    expect(drawn).toHaveLength(3)
    expect(drawn?.slice(1).every((words) => words.classList.contains('lg:col-span-1'))).toBe(true)
    expect(plain).toHaveLength(3)
    expect(plain?.every((words) => words.classList.contains('col-span-2') && !words.classList.contains('lg:col-span-1'))).toBe(true)
  })

  it('has a file for every drawing it can show', () => {
    const { container } = show(<Capabilities blockId="b" />, {
      title: '',
      intro: '',
      cards: ['layers', 'database', 'gauge', 'users'].map((icon) => ({ icon, title: icon, body: 'A line.', proof: '' })),
    })
    const sources = [...container.querySelectorAll('img')].map((image) => image.getAttribute('src') ?? '')
    expect(sources).toHaveLength(4)
    expect(sources.filter((source) => !existsSync(join(process.cwd(), 'public', source)))).toEqual([])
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

  it('shows a strip as a carousel a keyboard can reach, its caption opening the case (owner, 2026-12-16)', () => {
    show(<Gallery blockId="b" />, { title: 'Screens.', intro: '', images }, { layout: 'strip' })
    const strip = screen.getByRole('list', { name: 'Screens.' })
    expect(strip).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('link', { name: 'Trading' })).toHaveAttribute('href', '/work/proof')
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous screenshot' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: 'Next screenshot' })).toHaveAttribute('aria-disabled', 'false')
  })

  it('names the arrows in the page\'s language', () => {
    locale.current = 'ru'
    show(<Gallery blockId="b" />, { title: '', intro: '', images }, { layout: 'strip' })
    expect(screen.getByRole('button', { name: 'Предыдущий скриншот' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: 'Следующий скриншот' })).toHaveAttribute('aria-disabled', 'false')
  })

  it('counts the screenshot at the column\'s edge as the strip scrolls, and an arrow moves it by one', async () => {
    const user = userEvent.setup()
    show(<Gallery blockId="b" />, { title: 'Screens.', intro: '', images }, { layout: 'strip' })
    const strip = screen.getByRole('list', { name: 'Screens.' })
    const scrollTo = vi.fn()
    Object.assign(strip, { scrollTo })
    Object.defineProperties(strip, { scrollWidth: { value: 600 }, clientWidth: { value: 300 } })
    within(strip).getAllByRole('listitem').forEach((slide, index) => Object.defineProperty(slide, 'offsetLeft', { value: 20 + index * 200 }))

    await user.click(screen.getByRole('button', { name: 'Next screenshot' }))
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ left: 200 }))

    strip.scrollLeft = 200
    strip.dispatchEvent(new Event('scroll'))
    await waitFor(() => expect(screen.getByText('2 / 2')).toBeInTheDocument())
    // At the end the arrow stays focusable, so a keyboard keeps its place (review, 2026-12-16).
    const next = screen.getByRole('button', { name: 'Next screenshot' })
    expect(next).toHaveAttribute('aria-disabled', 'true')
    expect(next).toHaveFocus()
  })

  it('leaves Alt or Cmd with an arrow to the browser', () => {
    show(<Gallery blockId="b" />, { title: 'Screens.', intro: '', images }, { layout: 'strip' })
    const strip = screen.getByRole('list', { name: 'Screens.' })
    const scrollTo = vi.fn()
    Object.assign(strip, { scrollTo })
    const back = new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true })
    strip.dispatchEvent(back)
    expect(back.defaultPrevented).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('opens a screenshot large, at its place in the strip', async () => {
    const user = userEvent.setup()
    show(<Gallery blockId="b" />, { title: 'Screens.', intro: '', images }, { layout: 'strip' })
    const opener = screen.getByRole('button', { name: 'The budget screen' })
    await user.click(opener)
    const dialog = await screen.findByRole('dialog', { name: 'The budget screen' })
    expect(within(dialog).getByText('2 of 2')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(opener).toHaveFocus()
  })

  it('crops round the focal point the library holds, and keeps its top edge where none was set', () => {
    show(
      <Gallery blockId="b" />,
      {
        title: '',
        intro: '',
        images: [
          { image: '/a.png', imageFocus: '30% 20%', alt: 'Set', caption: '', href: '' },
          { image: '/b.png', alt: 'Unset', caption: '', href: '' },
          { image: '/c.png', imageFocus: 'top; color: red', alt: 'Malformed', caption: '', href: '' },
        ],
      },
      { layout: 'mosaic' },
    )
    expect(screen.getByRole('img', { name: 'Set' }).style.objectPosition).toBe('30% 20%')
    for (const name of ['Unset', 'Malformed']) {
      const picture = screen.getByRole('img', { name })
      expect(picture.style.objectPosition).toBe('')
      expect(picture).toHaveClass('object-top')
    }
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

describe('BentoGrid, with a focal point', () => {
  it('crops a tile’s picture round it, and only a well-formed one', () => {
    const tile = (image: string, imageFocus?: unknown) => ({ size: 'wide', value: '', title: image, body: '', image, imageFocus, href: '', live: false })
    const { container } = show(<BentoGrid blockId="b" />, {
      title: '',
      intro: '',
      tiles: [tile('/a.png', '30% 20%'), tile('/b.png'), tile('/c.png', 30)],
    })
    expect([...container.querySelectorAll('img')].map((img) => img.style.objectPosition)).toEqual(['30% 20%', '', ''])
  })
})

describe('ProjectsIntro', () => {
  it('opens the page with the H1 and a link, beside a radar a screen reader passes over', () => {
    const { container } = show(
      <ProjectsIntro blockId="b" first />,
      // As published before the radar: a picture the block no longer draws.
      { title: 'Three products.', body: 'Built end to end.', imageAlt: 'The trading screen', linkLabel: 'The demos' },
      { image: '/shot.png', linkHref: '/work' },
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Three products.' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'The demos' })).toHaveAttribute('href', '/work')
    expect(container.querySelector('.radar-scope')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('draws no link when its label is left empty', () => {
    show(<ProjectsIntro blockId="b" />, { title: 'Three products.', body: '', linkLabel: '' }, { linkHref: '/work' })
    expect(screen.queryByRole('link')).toBeNull()
  })
})

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getBlockDefinition } from '@norav/content-schema'
import { CaseStudy } from '../CaseStudy'

const useBlock = vi.hoisted(() => vi.fn())
// An empty snapshot: a link to a page it doesn't hold is a plain link, so no router is needed.
vi.mock('@/content/ContentProvider', () => ({
  useBlock,
  useContent: () => ({ locale: 'en', snapshot: { pages: [], collections: {} }, isPreview: false }),
}))

const EMPTY = getBlockDefinition('case_study')!.defaults.content as Record<string, unknown>

const withContent = (content: Record<string, unknown>) =>
  useBlock.mockReturnValue({ content: { ...EMPTY, ...content }, settings: {}, anchorId: null })

beforeAll(async () => {
  await import('@/i18n')
  // The page's section loader fetches these in the site (src/content/blocks.tsx).
  await (await import('@/i18n/lazy-namespaces')).loadNamespaces(['projects'])
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})

describe('CaseStudy', () => {
  beforeEach(() => useBlock.mockReset())

  it('renders nothing for a study nobody has written', () => {
    withContent({})
    const { container } = render(<CaseStudy blockId="a" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when the block is not on the page', () => {
    useBlock.mockReturnValue(undefined)
    const { container } = render(<CaseStudy blockId="a" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('reads its own row, because the type is placed once per study', () => {
    withContent({ title: 'Nova Prism' })
    render(<CaseStudy blockId="the-row" />)
    expect(useBlock).toHaveBeenCalledWith('case_study', 'the-row')
  })

  it('tells the whole story in order', () => {
    withContent({
      title: 'Nova Prism',
      description: 'A trading platform.',
      context: 'The context.',
      problem: 'The problem.',
      decisions: [{ title: 'Contract first', body: 'Because of the clients.' }],
      outcome: 'The outcome.',
      metrics: [{ label: 'Test files', value: '58' }],
      retro: 'The retro.',
      links: [{ label: 'Source', href: 'https://example.com/source' }],
    })
    const { container } = render(<CaseStudy blockId="a" first />)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Nova Prism')
    const order = ['A trading platform.', '58', 'The context.', 'The problem.', 'Contract first', 'The outcome.', 'The retro.', 'Source'].map(
      (text) => container.textContent!.indexOf(text),
    )
    expect(order.every((position) => position >= 0)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(screen.getByRole('link', { name: 'Source' })).toHaveAttribute('target', '_blank')
  })

  it('says what the work is, a contract or a project of my own, between the title and the summary', () => {
    withContent({ title: 'Nova Prism', description: 'A trading platform.', format: 'Freelance, about 10 h a week' })
    const { container } = render(<CaseStudy blockId="a" first />)
    expect(screen.getByText('Freelance, about 10 h a week')).toBeInTheDocument()
    expect(container.textContent).toMatch(/^Nova Prism.*Freelance, about 10 h a week.*A trading platform\./)
  })

  it('draws no format line for a study published before the field', () => {
    useBlock.mockReturnValue({
      content: { ...EMPTY, title: 'Nova Prism', description: 'A trading platform.', format: undefined },
      settings: {},
      anchorId: null,
    })
    const { container } = render(<CaseStudy blockId="a" first />)
    expect([...container.querySelectorAll('p')].map((line) => line.textContent)).toEqual(['A trading platform.'])
  })

  it('draws its system after the problem, named by its caption', () => {
    withContent({
      problem: 'The problem.',
      diagram: 'publish-pipeline',
      diagramCaption: 'How a publish reaches the page',
      decisions: [{ title: 'Bake it in', body: 'Because the CMS can fail.' }],
    })
    const { container } = render(<CaseStudy blockId="a" />)

    const figure = screen.getByRole('figure', { name: 'How a publish reaches the page' })
    expect(figure).toHaveClass('story-part')
    expect(figure.querySelectorAll('svg[data-drawing="publish-pipeline"]')).toHaveLength(2)
    const text = container.textContent!
    expect(text.indexOf('The problem.')).toBeLessThan(text.indexOf('How a publish reaches the page'))
    expect(text.indexOf('How a publish reaches the page')).toBeLessThan(text.indexOf('Bake it in'))
  })

  it('shows the screens right under the title and before the numbers (owner, 2026-12-18)', () => {
    withContent({
      title: 'Nova Prism',
      metrics: [{ label: 'Test files', value: '58' }],
      figures: [{ image: '/home-desktop.webp', alt: 'Home at 1440', caption: 'Home', portrait: false }],
    })
    const { container } = render(<CaseStudy blockId="a" first />)
    const screens = screen.getByRole('img', { name: 'Home at 1440' })
    const isBefore = (one: Element, other: Element) => Boolean(one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(isBefore(screen.getByRole('heading', { level: 1 }), screens)).toBe(true)
    expect(isBefore(screens, container.querySelector('dl')!)).toBe(true)
  })

  it('keeps the title and its words in one column, with the devices in the other (owner, 2026-12-21)', () => {
    withContent({
      title: 'Nova Prism',
      format: 'Freelance',
      description: 'A trading platform.',
      techStack: [{ name: 'React' }],
      figures: [{ image: '/home-desktop.webp', alt: 'Home', caption: '', portrait: false }],
    })
    const { container } = render(<CaseStudy blockId="a" first />)
    const header = container.querySelector('header')!
    expect([...header.children].map((line) => line.textContent)).toEqual(['Nova Prism', 'Freelance', 'A trading platform.', 'React'])
    const row = header.parentElement!
    expect(row).toHaveClass('lg:grid-cols-12')
    expect(row.children).toHaveLength(2)
    expect(header).toHaveClass('lg:col-span-5')
    expect(row.lastElementChild).toHaveClass('lg:col-span-7')
    expect(row.lastElementChild).toContainElement(screen.getByRole('img', { name: 'Home' }))
  })

  it('gives the words the whole width when there are no screenshots', () => {
    withContent({ title: 'Nova Prism', description: 'A trading platform.' })
    const { container } = render(<CaseStudy blockId="a" first />)
    const header = container.querySelector('header')!
    expect(header).not.toHaveClass('lg:col-span-5')
    expect(header.parentElement).not.toHaveClass('lg:grid-cols-12')
  })

  it('gives the devices the whole width when a demo above holds the title', () => {
    withContent({ figures: [{ image: '/home-desktop.webp', alt: 'Home', caption: '', portrait: false }] })
    render(<CaseStudy blockId="a" />)
    expect(screen.getByRole('figure').closest('.grid')).not.toHaveClass('lg:grid-cols-12')
  })

  it('loads the first screen at once only when it opens the page', () => {
    const figures = [
      { image: '/home-desktop.webp', alt: 'Home', caption: '', portrait: false },
      { image: '/list-desktop.webp', alt: 'List', caption: '', portrait: false },
    ]
    withContent({ title: 'Nova Prism', figures })
    const { unmount } = render(<CaseStudy blockId="a" first />)
    expect(screen.getByAltText('Home')).toHaveAttribute('loading', 'eager')
    expect(screen.getByAltText('List')).toHaveAttribute('loading', 'lazy')
    unmount()
    render(<CaseStudy blockId="a" />)
    expect(screen.getByAltText('Home')).toHaveAttribute('loading', 'lazy')
  })

  it('ends without an empty part when there is no retro', () => {
    withContent({ outcome: 'It is live.', links: [{ label: 'Play', href: 'https://example.com' }] })
    render(<CaseStudy blockId="a" />)
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Outcome'])
    expect(screen.getByRole('link', { name: 'Play' })).toBeInTheDocument()
  })

  it('draws no system for a row without one, as every row before the field', () => {
    withContent({ problem: 'The problem.' })
    const { container } = render(<CaseStudy blockId="a" />)
    expect(container.querySelector('[data-diagram]')).toBeNull()
  })

  it("draws nothing for a diagram the kit doesn't know, and the rest of the story still shows", () => {
    withContent({ problem: 'The problem.', diagram: 'nothing-drawn', diagramCaption: 'A caption' })
    const { container } = render(<CaseStudy blockId="a" />)
    expect(container.querySelector('[data-diagram]')).toBeNull()
    expect(screen.getByText('The problem.')).toBeInTheDocument()
  })

  it('hides every part with nothing in it, labels included', () => {
    withContent({ context: 'Only this.' })
    const { container } = render(<CaseStudy blockId="a" />)

    expect(screen.getAllByRole('heading')).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Context')
    expect(container.querySelector('header')).toBeNull()
    expect(container.querySelector('dl, ol, ul, figure')).toBeNull()
  })

  it('titles itself h2 when it does not open the page, so the page keeps one H1', () => {
    withContent({ title: 'Nova Prism' })
    render(<CaseStudy blockId="a" />)
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Nova Prism')
  })

  it('names each number before its value, as a description list needs', () => {
    withContent({ metrics: [{ label: 'Test files', value: '58' }] })
    const { container } = render(<CaseStudy blockId="a" />)
    const row = container.querySelector('dl > div')!
    expect([...row.children].map((child) => child.tagName)).toEqual(['DT', 'DD'])
  })

  it('takes a tool named twice, or two links with the same text, without a key collision', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    withContent({
      title: 'Twice',
      techStack: [{ name: 'React' }, { name: 'React' }],
      links: [
        { label: 'Source', href: 'https://example.com' },
        { label: 'Source', href: 'https://example.com' },
      ],
    })
    render(<CaseStudy blockId="a" />)
    expect(screen.getByText('React · React')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Source' })).toHaveLength(2)
    expect(error.mock.calls.filter(([message]) => /same key/.test(String(message)))).toEqual([])
    error.mockRestore()
  })

  it('draws no eyebrow, even a filled one: the title says what the page is (comp B)', () => {
    withContent({ sectionLabel: 'Case study', title: 'Nova Prism', context: 'The context.', decisions: [{ title: 'A', body: 'B' }] })
    const { container } = render(<CaseStudy blockId="a" first />)
    expect(screen.queryByText('Case study')).toBeNull()
    expect(container.querySelector('.label-mono')).toBeNull()
  })

  it('lists the stack as one line, as the work cards do', () => {
    withContent({ title: 'norav.dev', techStack: [{ name: 'Next.js' }, { name: 'PostgreSQL' }, { name: 'Vite' }] })
    const { container } = render(<CaseStudy blockId="a" first />)
    expect(screen.getByText('Next.js · PostgreSQL · Vite')).toBeInTheDocument()
    expect(container.querySelector('ul')).toBeNull()
  })

  it('names each decision with a heading under the part, in the order written', () => {
    withContent({ decisions: [{ title: 'Bake it in', body: 'Because the CMS can fail.' }, { title: 'One registry', body: 'For all three.' }] })
    render(<CaseStudy blockId="a" />)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Decisions')
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Bake it in', 'One registry'])
  })

  it('keeps a page of the site in the same tab, and opens another site in a new one', () => {
    withContent({
      links: [
        { label: 'The post', href: '/writing/baked-content' },
        { label: 'Source', href: 'https://example.com/source' },
      ],
    })
    render(<CaseStudy blockId="a" />)
    expect(screen.getByRole('link', { name: 'The post' })).toHaveAttribute('href', '/writing/baked-content')
    expect(screen.getByRole('link', { name: 'The post' })).not.toHaveAttribute('target')
    expect(screen.getByRole('link', { name: 'Source' })).toHaveAttribute('rel', 'noreferrer')
  })

  it('leaves the heading to a demo above it', () => {
    withContent({ context: 'Under a widget.' })
    render(<CaseStudy blockId="a" />)
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
  })

  it('shows a screenshot with its alt text', () => {
    withContent({ figures: [{ image: '/shot.png', alt: 'The ledger', caption: 'The ledger view', portrait: false }] })
    render(<CaseStudy blockId="a" />)

    expect(screen.getByRole('img', { name: 'The ledger' })).toHaveAttribute('src', '/shot.png')
    expect(screen.getByText('The ledger view')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'The ledger' })).toHaveAttribute('aria-haspopup', 'dialog')
  })

  it('opens a picture full size and steps through them (owner, 2026-12-16)', async () => {
    const user = userEvent.setup()
    withContent({
      figures: [
        { image: '/a.png', alt: 'First', caption: 'One', portrait: false },
        { image: '/c.png', alt: 'Second', caption: 'Two', portrait: false },
      ],
    })
    render(<CaseStudy blockId="a" />)
    const opener = screen.getByRole('button', { name: 'Second' })
    await user.click(opener)
    const dialog = await screen.findByRole('dialog', { name: 'Second' })
    expect(within(dialog).getByText('2 of 2')).toBeInTheDocument()
    await user.keyboard('{ArrowLeft}')
    expect(within(screen.getByRole('dialog')).getByText('1 of 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(opener).toHaveFocus()
  })

  it('keeps the still\'s own frame before it loads, so what follows stays where it will be', () => {
    withContent({
      figures: [
        { image: 'https://blob.example/shot.webp', alt: 'Library', caption: '', portrait: true, width: 1600, height: 1000 },
        { image: '/assets/case-studies/norav/validation-v1.webp', alt: 'Site file', caption: '', portrait: true },
      ],
    })
    render(<CaseStudy blockId="a" />)

    for (const name of ['Library', 'Site file']) {
      const still = screen.getByRole('img', { name })
      expect(still.style.aspectRatio).toBe('1600 / 1000')
      expect(still).toHaveAttribute('width', '1600')
      expect(still).toHaveAttribute('height', '1000')
    }
  })

  it('keeps a 9:16 frame for an upright still nothing knows the size of', () => {
    withContent({
      figures: [
        { image: '/tall.png', alt: 'Tall', caption: '', portrait: true },
      ],
    })
    render(<CaseStudy blockId="a" />)

    expect(screen.getByRole('img', { name: 'Tall' }).style.aspectRatio).toBe('auto 9 / 16')
    expect(screen.getByRole('img', { name: 'Tall' })).not.toHaveAttribute('width')
  })

  it('puts the captures on the devices and leaves an upright one on its own in the grid under them (owner, 2026-12-18)', () => {
    withContent({
      figures: [
        { image: '/home-desktop.webp', alt: 'Home at 1440', caption: 'Home', portrait: false },
        { image: '/home-phone.webp', alt: 'Home at 375', caption: '', portrait: true },
        { image: '/alone.webp', alt: 'On its own', caption: '', portrait: true },
      ],
    })
    render(<CaseStudy blockId="a" />)

    const figureOf = (name: string) => screen.getByRole('img', { name }).closest('figure')
    expect(figureOf('Home at 1440')).toBe(figureOf('Home at 375'))
    expect(figureOf('On its own')).not.toBe(figureOf('Home at 1440'))
  })

  it('skips a clip, which a version restored from before 2026-12-18 can still hold', () => {
    withContent({ figures: [{ image: '/poster.png', video: '/clip.mp4', alt: 'A set of reps', caption: 'Reps', portrait: false, autoplay: true }] })
    const { container } = render(<CaseStudy blockId="a" />)

    expect(container.querySelector('video, img')).toBeNull()
    expect(screen.queryByText('Reps')).toBeNull()
  })
})

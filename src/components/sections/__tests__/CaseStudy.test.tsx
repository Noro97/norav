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
    const order = ['The context.', 'The problem.', 'Contract first', 'The outcome.', '58', 'The retro.', 'Source'].map(
      (text) => container.textContent!.indexOf(text),
    )
    expect(order.every((position) => position >= 0)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(screen.getByRole('link', { name: 'Source' })).toHaveAttribute('target', '_blank')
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

  it('shows a screenshot with its alt text, and no player', () => {
    withContent({ figures: [{ image: '/shot.png', video: '', alt: 'The ledger', caption: 'The ledger view', portrait: false, autoplay: false }] })
    const { container } = render(<CaseStudy blockId="a" />)

    expect(screen.getByRole('img', { name: 'The ledger' })).toHaveAttribute('src', '/shot.png')
    expect(screen.getByText('The ledger view')).toBeInTheDocument()
    expect(container.querySelector('video')).toBeNull()
    expect(screen.getByRole('button', { name: 'The ledger' })).toHaveAttribute('aria-haspopup', 'dialog')
  })

  it('opens a still full size and steps through the stills, not the clips (owner, 2026-12-16)', async () => {
    const user = userEvent.setup()
    withContent({
      figures: [
        { image: '/a.png', video: '', alt: 'First', caption: 'One', portrait: false, autoplay: false },
        { image: '/b.png', video: '/b.mp4', alt: 'Clip', caption: '', portrait: false, autoplay: false },
        { image: '/c.png', video: '', alt: 'Second', caption: 'Two', portrait: false, autoplay: false },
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
        { image: 'https://blob.example/shot.webp', video: '', alt: 'Library', caption: '', portrait: false, autoplay: false, width: 1600, height: 1000 },
        { image: '/assets/case-studies/norav/validation-v1.webp', video: '', alt: 'Site file', caption: '', portrait: false, autoplay: false },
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

  it('keeps a 16:9 frame, or 9:16 for phone footage, for a still nothing knows the size of', () => {
    withContent({
      figures: [
        { image: '/wide.png', video: '', alt: 'Wide', caption: '', portrait: false, autoplay: false },
        { image: '/tall.png', video: '', alt: 'Tall', caption: '', portrait: true, autoplay: false },
      ],
    })
    render(<CaseStudy blockId="a" />)

    expect(screen.getByRole('img', { name: 'Wide' }).style.aspectRatio).toBe('auto 16 / 9')
    expect(screen.getByRole('img', { name: 'Tall' }).style.aspectRatio).toBe('auto 9 / 16')
    expect(screen.getByRole('img', { name: 'Wide' })).not.toHaveAttribute('width')
  })

  it('sets a desktop capture and its phone capture side by side from md up', () => {
    withContent({
      figures: [
        { image: '/home-desktop.webp', video: '', alt: 'Home at 1440', caption: '', portrait: false, autoplay: false },
        { image: '/home-phone.webp', video: '', alt: 'Home at 375', caption: '', portrait: true, autoplay: false },
        { image: '/clip-poster.webp', video: '', alt: 'A walkthrough', caption: '', portrait: false, autoplay: false },
      ],
    })
    render(<CaseStudy blockId="a" />)

    const figureOf = (name: string) => screen.getByRole('img', { name }).closest('figure')
    expect(figureOf('Home at 1440')).toHaveClass('md:col-span-9')
    expect(figureOf('Home at 375')).toHaveClass('md:col-span-3')
    expect(figureOf('A walkthrough')).toHaveClass('md:col-span-12')
  })

  it('turns a figure with a video into a player, with the image as its poster', () => {
    withContent({ figures: [{ image: '/poster.png', video: '/clip.mp4', alt: 'A set of reps', caption: '', portrait: true, autoplay: false }] })
    const { container } = render(<CaseStudy blockId="a" />)

    expect(screen.getByRole('button', { name: /A set of reps/ })).toBeInTheDocument()
    expect(container.querySelector('img')).toHaveAttribute('src', '/poster.png')
    expect(container.querySelector('video')).toBeNull()
  })
})

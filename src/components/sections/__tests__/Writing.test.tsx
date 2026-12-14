import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Writing } from '../Writing'

const useBlock = vi.hoisted(() => vi.fn())
const useContent = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock, useContent }))

const post = (slug: string, title: string, publishedAt: string) => ({
  slug,
  data: {
    title,
    excerpt: `${title}, in short.`,
    bodyHtml: `<p>${title}</p>`,
    cover: '',
    tags: [],
    publishedAt,
    readingMinutes: 5,
    seo: {},
    lang: 'en',
  },
})

const block = {
  anchorId: null,
  settings: { accent: '' },
  content: {
    headGlyph: '✎',
    headLabel: 'Writing',
    title: 'Notes on',
    titleAccent: 'how the software gets built',
    titleTail: '.',
    readLabel: 'Read',
    // What 0020 seeded to lay the page out: never shown.
    posts: [{ date: 'Apr 2026', reads: '8 min', title: 'Why I stopped charging hourly', excerpt: 'Seeded.', href: '' }],
  },
}

const withPosts = (posts: ReturnType<typeof post>[], locale = 'en') =>
  useContent.mockReturnValue({ locale, snapshot: { pages: [], collections: { posts } } })

const renderWriting = (first?: boolean) =>
  render(
    <MemoryRouter>
      <Writing blockId="writing" first={first} />
    </MemoryRouter>,
  )

describe('Writing (S30)', () => {
  beforeEach(() => {
    useBlock.mockReturnValue(block)
    withPosts([post('baked-content', 'Why this site bakes its content into the build', '2026-11-28T09:00:00.000Z')])
  })

  it('renders nothing when the block is not on the page', () => {
    useBlock.mockReturnValue(undefined)
    const { container } = renderWriting()
    expect(container).toBeEmptyDOMElement()
  })

  it('opens the page with its title as one heading, and no eyebrow', () => {
    renderWriting(true)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Notes on how the software gets built.')
    expect(screen.queryByText('Writing')).not.toBeInTheDocument()
    expect(screen.queryByText('✎')).not.toBeInTheDocument()
  })

  it('titles its section one level down further into a page', () => {
    renderWriting()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Notes on how the software gets built.')
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Why this site bakes its content into the build')
  })

  it('links each published post by its title, with its date, reading time, excerpt and cover', () => {
    renderWriting(true)
    const card = screen.getByRole('listitem')
    const link = within(card).getByRole('link', { name: 'Why this site bakes its content into the build' })
    expect(link).toHaveAttribute('href', '/writing/baked-content')
    expect(within(card).getByRole('heading', { level: 2 })).toContainElement(link)
    expect(within(card).getByText('Nov 2026 · 5 min')).toBeInTheDocument()
    expect(within(card).getByText('Why this site bakes its content into the build, in short.')).toBeInTheDocument()
    expect(within(card).getByText('Read')).toBeInTheDocument()
    const cover = card.querySelector('img')!
    expect(cover).toHaveAttribute('alt', '')
    expect(cover).toHaveAttribute('loading', 'lazy')
    expect(cover.getAttribute('src')).toMatch(/^\/covers\/writing\/baked-content\.[0-9a-f]{8}\.svg$/)
    expect(card.querySelector('[lang]')).toBeNull()
  })

  it('crops a cover round its focal point, and leaves the centre without a valid one', () => {
    const withCover = (slug: string, cover: string, coverFocus?: unknown) => {
      const entry = post(slug, slug, '2026-11-02T00:00:00.000Z')
      return { ...entry, data: { ...entry.data, cover, coverFocus } }
    }
    withPosts([withCover('a', 'https://store.test/a.webp', '50% 10%'), withCover('b', 'https://store.test/b.webp'), withCover('c', 'https://store.test/c.webp', 'top')])
    renderWriting()
    const covers = screen.getAllByRole('listitem').map((card) => card.querySelector('img')!.style.objectPosition)
    expect(covers).toEqual(['50% 10%', '', ''])
  })

  it('never shows the cards the block was seeded with', () => {
    renderWriting()
    expect(screen.queryByText('Why I stopped charging hourly')).not.toBeInTheDocument()
  })

  it('shows the three newest posts at most', () => {
    withPosts([
      post('d', 'Fourth', '2026-12-04T00:00:00.000Z'),
      post('c', 'Third', '2026-12-03T00:00:00.000Z'),
      post('b', 'Second', '2026-12-02T00:00:00.000Z'),
      post('a', 'First', '2026-12-01T00:00:00.000Z'),
    ])
    renderWriting()
    expect(screen.getAllByRole('listitem').map((item) => item.querySelector('h3')?.textContent)).toEqual(['Fourth', 'Third', 'Second'])
  })

  it('links a Russian page to the post under /ru, with the time in Russian', () => {
    withPosts([post('baked-content', 'Why this site bakes its content into the build', '2026-11-28T09:00:00.000Z')], 'ru')
    renderWriting(true)
    expect(screen.getByRole('link', { name: 'Why this site bakes its content into the build' })).toHaveAttribute(
      'href',
      '/ru/writing/baked-content',
    )
    expect(screen.getByText(/5 мин$/)).toBeInTheDocument()
    // The post is in English until it's translated: its words say so, the card's own stay Russian.
    expect(screen.getByRole('heading', { level: 2 })).toHaveAttribute('lang', 'en')
    expect(screen.getByText('Why this site bakes its content into the build, in short.')).toHaveAttribute('lang', 'en')
    expect(screen.getByText(/5 мин$/)).not.toHaveAttribute('lang')
  })

  it('says nothing is published yet, rather than drawing an empty list', () => {
    withPosts([])
    renderWriting(true)
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.getByText('Nothing published yet — the first notes are being written.')).toBeInTheDocument()
  })
})

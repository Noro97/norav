import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LabCarousel } from '../lab/LabCarousel'

const useBlock = vi.hoisted(() => vi.fn())
const useCollection = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({
  useBlock,
  useCollection,
  useContent: () => ({ snapshot: { pages: [] }, locale: 'en', isPreview: false }),
}))
vi.mock('@/motion/Enhance', () => ({ Enhance: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }))

const exhibit = (slug: string, extra: Record<string, string> = {}) => ({
  id: slug,
  slug,
  data: { title: `${slug} title`, line: `${slug} line.`, href: `/lab/${slug}`, poster: `/assets/lab/${slug}-v1.webp`, ...extra },
})

const show = (first?: boolean) =>
  render(
    <MemoryRouter>
      <LabCarousel blockId="lab-carousel" first={first} />
    </MemoryRouter>,
  )

describe('LabCarousel', () => {
  beforeEach(() => {
    useBlock.mockReturnValue({
      content: { title: 'Experiments.', description: 'In their own app.', linkLabel: 'Open the Lab' },
      settings: { linkHref: '/lab/' },
    })
    useCollection.mockReturnValue([exhibit('thermal'), exhibit('camera', { poster: '' }), exhibit('legal')])
  })

  it('shows every exhibit that has a poster once, each a link named by its title', () => {
    show()
    expect(screen.getAllByRole('heading', { level: 3 }).map((card) => card.textContent)).toEqual(['thermal title', 'legal title'])
    expect(screen.getByRole('link', { name: 'legal title' })).toHaveAttribute('href', '/lab/legal')
    expect(screen.getByText('legal line.')).toBeInTheDocument()
  })

  it('says what the Lab is over the belt, and leads into it', () => {
    show()
    expect(screen.getByRole('img', { name: 'Creative Lab' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Experiments.' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open the Lab' })).toHaveAttribute('href', '/lab/')
  })

  it('shows the side of a poster its subject is on, and a library image by its own focal point', () => {
    useCollection.mockReturnValue([exhibit('slow-query'), exhibit('legal', { posterFocus: '30% 40%' }), exhibit('newcomer')])
    const { container } = show()
    const positions = [...container.querySelectorAll('img')].map((image) => image.style.objectPosition)
    expect(positions).toEqual(['100% 50%', '30% 40%', ''])
  })

  it('draws nothing without exhibits', () => {
    useCollection.mockReturnValue([exhibit('camera', { poster: '' })])
    expect(show().container).toBeEmptyDOMElement()
  })

  it('gives the page its H1 when it opens one', () => {
    show(true)
    expect(screen.getByRole('heading', { level: 1, name: 'Experiments.' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2)
  })
})

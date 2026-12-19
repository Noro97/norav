import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Testimonials } from '../Testimonials'

const { useBlock, useContent, useMediaQuery } = vi.hoisted(() => ({ useBlock: vi.fn(), useContent: vi.fn(), useMediaQuery: vi.fn() }))
vi.mock('@/content/ContentProvider', () => ({ useBlock, useContent }))
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery }))

const quote = (over: Record<string, string> = {}) => ({
  tag: 'Quality',
  quote: 'Shipped in a week.',
  author: 'Ann B.',
  role: 'CTO',
  company: 'Acme',
  linkedin: 'https://www.linkedin.com/in/ann/',
  ...over,
})
const second = quote({ tag: 'Discipline', quote: 'Held up under load.', author: 'Carl D.', role: 'CEO' })
const third = quote({ tag: 'Logic', quote: 'Asked first.', author: 'Eve F.', role: 'Lead' })

const show = (...quotes: ReturnType<typeof quote>[]) => {
  useBlock.mockReturnValue({ content: { sectionLabel: '', title: 'What people say', description: '', quotes }, settings: {}, anchorId: null })
  return render(<Testimonials blockId="b" />)
}

describe('Testimonials', () => {
  beforeEach(() => {
    useBlock.mockReset()
    useContent.mockReturnValue({ locale: 'en' })
    useMediaQuery.mockReturnValue(false)
  })
  afterEach(() => vi.useRealTimers())

  it('draws each quote as a figure: its topic, its words, and who said them', () => {
    show(quote(), second)
    const figures = screen.getAllByRole('figure')
    expect(figures).toHaveLength(2)

    const [card] = figures
    expect(within(card!).getByText('Quality')).toBeInTheDocument()
    expect(card!.querySelector('blockquote')).toHaveTextContent('“Shipped in a week.”')
    const signature = within(card!.querySelector('figcaption')!)
    for (const words of ['AB', 'Ann B.', 'CTO', 'Acme']) expect(signature.getByText(words)).toBeInTheDocument()
    expect(signature.getByRole('link', { name: 'Ann B. on LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/ann/')
  })

  it('leaves out a quote with no name or no role', () => {
    show(quote(), second, quote({ author: 'No Role', role: '' }), quote({ author: ' ', role: 'Nobody' }))
    expect(screen.getAllByRole('figure')).toHaveLength(2)
    expect(screen.queryByText('No Role')).not.toBeInTheDocument()
    expect(screen.queryByText('Nobody')).not.toBeInTheDocument()
  })

  it('draws nothing at all with fewer than two signed quotes', () => {
    const { container } = show(quote(), quote({ author: 'No Role', role: '' }))
    expect(container).toBeEmptyDOMElement()
  })

  it('draws no link for an author with no profile', () => {
    show(quote({ linkedin: '' }), second)
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })

  it('names its controls in the language of the page', () => {
    useContent.mockReturnValue({ locale: 'ru' })
    show(quote(), second)
    expect(screen.getByText('«Shipped in a week.»')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ann B. в LinkedIn' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Отзыв 1 из 2' })).toHaveAttribute('aria-current', 'true')
  })

  it('moves by a dot and by the arrow keys on a phone, and the dot follows the scroll', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout'] })
    show(quote(), second, third)
    const list = screen.getByRole('list', { name: 'What people say' })
    expect(list).toHaveAttribute('tabindex', '0')
    const scrollTo = vi.fn()
    Object.assign(list, { scrollTo })
    Object.defineProperties(list, { scrollWidth: { value: 900 }, clientWidth: { value: 300 } })
    Array.from(list.children).forEach((slide, index) => Object.defineProperty(slide, 'offsetLeft', { value: 20 + index * 300 }))

    fireEvent.click(screen.getByRole('button', { name: 'Quote 3 of 3' }))
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ left: 600 }))
    act(() => vi.runAllTimers())

    list.scrollLeft = 300
    fireEvent.scroll(list)
    act(() => vi.runAllTimers())
    expect(screen.getByRole('button', { name: 'Quote 2 of 3' })).toHaveAttribute('aria-current', 'true')

    fireEvent.keyDown(list, { key: 'ArrowLeft' })
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ left: 0 }))
  })

  it('is no stop for the keyboard once the cards stand side by side', () => {
    useMediaQuery.mockReturnValue(true)
    show(quote(), second)
    expect(screen.getByRole('list', { name: 'What people say' })).not.toHaveAttribute('tabindex')
  })
})

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/i18n'
import { composerBlock } from '@norav/content-schema'
import { Composer } from '../composer/Composer'

const useBlock = vi.hoisted(() => vi.fn())
const locale = vi.hoisted(() => ({ current: 'en' }))
const page = (slug: string) => ({ slug, seo: {}, blocks: [{ id: slug, type: 'x', anchorId: null, content: {}, settings: {} }] })
vi.mock('@/content/ContentProvider', () => ({
  useBlock,
  useContent: () => ({
    snapshot: { pages: [page(''), page('work'), page('contact')] },
    locale: locale.current,
    isPreview: false,
  }),
  useAnchorPages: () => new Map(),
}))

/** The content as publish leaves it: parsed, so every part has its kind's fields. */
function show(content: unknown, settings: object = {}, first = false) {
  const parsed = composerBlock.content.parse(content)
  useBlock.mockReturnValue({ content: parsed, settings, anchorId: null })
  return render(
    <MemoryRouter>
      <Composer blockId="c" first={first} />
    </MemoryRouter>,
  )
}

afterEach(() => {
  useBlock.mockReset()
  locale.current = 'en'
})

const ref = (title: string, href: string) => ({
  ref: 'page:00000000-0000-4000-8000-000000000001',
  kind: 'page',
  title,
  text: 'What it is & why.',
  href,
  image: '',
})

describe('Composer', () => {
  it('draws nothing when the snapshot has no such block', () => {
    useBlock.mockReturnValue(undefined)
    const { container } = render(
      <MemoryRouter>
        <Composer blockId="missing" />
      </MemoryRouter>,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('gives the first heading the page’s H1 when it opens the page, and skips no level after it', () => {
    show(
      {
        parts: [
          { kind: 'heading', heading: 'Built from parts', size: 'large' },
          { kind: 'heading', heading: 'A smaller one', size: 'medium' },
          { kind: 'heading', heading: 'Another large', size: 'large' },
          { kind: 'heading', heading: 'Under it', size: 'medium' },
          { kind: 'cards', cardColumns: '2', cards: [{ ref: '', title: 'A card', text: '', image: '', link: { label: '', href: '' } }] },
        ],
      },
      {},
      true,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Built from parts' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'A smaller one' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Another large' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Under it' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 4, name: 'A card' })).toBeInTheDocument()
  })

  it('draws rich text as elements, links it in the page’s language, and shows a link it cannot trust as words', () => {
    locale.current = 'ru'
    const { container } = show({
      parts: [{ kind: 'text', body: 'See <strong>the work</strong> and <a href="/work">every case</a>.<br>Next line.' }],
    })
    expect(container.querySelector('strong')).toHaveTextContent('the work')
    expect(screen.getByRole('link', { name: 'every case' })).toHaveAttribute('href', '/ru/work')
    expect(container.querySelector('br')).not.toBeNull()
    expect(container.innerHTML).not.toContain('&lt;strong')
  })

  it('leads with the dark button on coral, the field’s own colour, and links each where it says', () => {
    const { container } = show(
      {
        parts: [
          {
            kind: 'buttons',
            buttons: [
              { link: { label: 'Get in touch', href: '/contact' }, style: 'primary' },
              { link: { label: 'The CV', href: '/cv' }, style: 'outline' },
            ],
          },
        ],
      },
      { background: 'coral', align: 'center' },
    )
    expect(container.querySelector('.contact-field')).not.toBeNull()
    expect(screen.getByRole('link', { name: 'Get in touch' })).not.toHaveClass('metal-accent')
    expect(screen.getByRole('link', { name: 'The CV' })).toHaveClass('metal-accent')
    expect(screen.getByRole('link', { name: 'The CV' })).toHaveAttribute('href', '/cv')
  })

  it('makes a card from what a reference resolved to, and lets the card’s own words win', () => {
    show({
      parts: [
        { kind: 'heading', heading: 'Elsewhere', size: 'large' },
        {
          kind: 'cards',
          cardColumns: '2',
          cards: [
            { ref: ref('Work', '/work') },
            { ref: ref('Contact', '/contact'), title: 'Say hello', link: { label: 'Write', href: '/contact' } },
          ],
        },
      ],
    })
    const cards = screen.getAllByRole('listitem')
    expect(within(cards[0]!).getByRole('heading', { level: 3 })).toHaveTextContent('Work')
    expect(within(cards[0]!).getByRole('link', { name: 'Work' })).toHaveAttribute('href', '/work')
    expect(within(cards[0]!).getByText('What it is & why.')).toBeInTheDocument()
    expect(within(cards[1]!).getByRole('heading', { level: 3 })).toHaveTextContent('Say hello')
    expect(within(cards[1]!).getByRole('link', { name: 'Write' })).toHaveAttribute('href', '/contact')
  })

  it('lays two columns of parts side by side', () => {
    show({
      parts: [
        {
          kind: 'columns',
          split: 'wide-left',
          left: [{ kind: 'text', body: 'Left words' }],
          right: [{ kind: 'quote', quote: 'Right words', cite: 'Someone', role: '' }],
        },
      ],
    })
    expect(screen.getByText('Left words')).toBeInTheDocument()
    expect(screen.getByText('Right words').closest('blockquote')).not.toBeNull()
    expect(screen.getByText('Someone')).toBeInTheDocument()
  })

  it('opens a gallery picture large, steps with the arrow keys, and gives focus back on close', async () => {
    const user = userEvent.setup()
    show({
      parts: [
        {
          kind: 'gallery',
          images: [
            { image: '/a.webp', alt: 'First shot', caption: 'One' },
            { image: '/b.webp', alt: 'Second shot', caption: 'Two' },
          ],
        },
      ],
    })
    const opener = screen.getByRole('button', { name: 'First shot' })
    await user.click(opener)
    const dialog = await screen.findByRole('dialog', { name: 'First shot' })
    expect(within(dialog).getByText('1 of 2')).toBeInTheDocument()
    await user.keyboard('{ArrowRight}')
    expect(within(screen.getByRole('dialog')).getByText('2 of 2')).toBeInTheDocument()
    // With a modifier the arrows are the browser's: Alt+Left goes back a page.
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}')
    expect(within(screen.getByRole('dialog')).getByText('2 of 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(opener).toHaveFocus()
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LabTeaser } from '../LabTeaser'

const useBlock = vi.hoisted(() => vi.fn())
const useCollection = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock, useCollection }))

const exhibit = (slug: string, extra: Record<string, string> = {}) => ({
  id: slug,
  slug,
  data: {
    title: `${slug} title`,
    line: `${slug} line.`,
    href: `/lab/#${slug}`,
    poster: `/assets/lab/${slug}-v1.webp`,
    clip: '',
    ...extra,
  },
})

const teaser = (count = 3) => ({
  anchorId: 'lab',
  content: { sectionLabel: 'Lab', title: 'Experiments.', description: 'In their own app.', linkLabel: 'Open the Lab' },
  settings: { count, linkHref: '/lab/' },
})

/** What the visitor's device answers: a mouse or a finger, and whether they asked for less motion. */
function device({ hover, reducedMotion }: { hover: boolean; reducedMotion: boolean }) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduced-motion') ? reducedMotion : hover,
    addEventListener() {},
    removeEventListener() {},
  }))
}

describe('LabTeaser', () => {
  beforeEach(() => {
    useBlock.mockReturnValue(teaser())
    device({ hover: true, reducedMotion: false })
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('shows the first exhibits that have a poster, as plain links into the Lab', () => {
    useCollection.mockReturnValue([
      exhibit('thermal'),
      exhibit('camera', { poster: '' }),
      exhibit('globe'),
      exhibit('2048'),
      exhibit('bomber'),
    ])
    const { container } = render(<LabTeaser blockId="lab" />)

    const cards = screen.getAllByRole('heading', { level: 3 })
    expect(cards.map((card) => card.textContent)).toEqual(['thermal title', 'globe title', '2048 title'])
    // Plain hrefs, rendered without a router: a router link would stay in this app.
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/lab/#thermal',
      '/lab/#globe',
      '/lab/#2048',
      '/lab/',
    ])
    expect(screen.getByRole('link', { name: 'Open the Lab' })).toBeInTheDocument()

    const posters = container.querySelectorAll('img')
    expect([...posters].map((img) => img.getAttribute('loading'))).toEqual(['lazy', 'lazy', 'lazy'])
    expect([...posters].every((img) => img.getAttribute('alt') === '')).toBe(true)
    expect([...posters].every((img) => img.getAttribute('width') && img.getAttribute('height'))).toBe(true)
  })

  it('crops a poster, and the clip over it, round the focal point published beside it', () => {
    useCollection.mockReturnValue([
      exhibit('thermal', { posterFocus: '20% 80%', clip: '/assets/lab/thermal-v1.mp4' }),
      exhibit('globe', { posterFocus: 'centre' }),
    ])
    const { container } = render(<LabTeaser blockId="lab" />)
    fireEvent.pointerEnter(container.querySelector('li')!, { pointerType: 'mouse' })
    expect(container.querySelector('video')!.style.objectPosition).toBe('20% 80%')
    expect([...container.querySelectorAll('img')].map((img) => img.style.objectPosition)).toEqual(['20% 80%', ''])
  })

  it('crops the generated plate round the focal point published beside it', () => {
    useBlock.mockReturnValue({
      ...teaser(),
      content: { ...teaser().content, plateCaption: 'Generated.' },
      settings: { count: 3, linkHref: '/lab/', plate: 'https://store.test/plate.webp', plateFocus: '90% 40%' },
    })
    useCollection.mockReturnValue([exhibit('thermal')])
    const { container } = render(<LabTeaser blockId="lab" />)
    expect(container.querySelector<HTMLImageElement>('.lab-plate img')!.style.objectPosition).toBe('90% 40%')
  })

  it('respects the count it is given', () => {
    useBlock.mockReturnValue(teaser(1))
    useCollection.mockReturnValue([exhibit('thermal'), exhibit('globe')])
    render(<LabTeaser blockId="lab" />)
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1)
  })

  it('renders nothing with no exhibits to show, or no block', () => {
    useCollection.mockReturnValue([exhibit('camera', { poster: '' })])
    const { container, rerender } = render(<LabTeaser blockId="lab" />)
    expect(container).toBeEmptyDOMElement()

    useBlock.mockReturnValue(undefined)
    useCollection.mockReturnValue([exhibit('thermal')])
    rerender(<LabTeaser blockId="lab" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('loads no clip until a mouse points at the card, and stops it when it leaves', () => {
    useCollection.mockReturnValue([exhibit('thermal', { clip: '/assets/lab/thermal-v1.mp4' })])
    const { container } = render(<LabTeaser blockId="lab" />)
    expect(container.querySelector('video')).toBeNull()

    const card = container.querySelector('li')!
    fireEvent.pointerEnter(card, { pointerType: 'mouse' })
    const video = container.querySelector('video')!
    expect(video.getAttribute('src')).toBe('/assets/lab/thermal-v1.mp4')
    expect(video.muted).toBe(true)
    expect(video.getAttribute('aria-hidden')).toBe('true')
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()

    fireEvent.pointerLeave(card, { pointerType: 'mouse' })
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
  })

  it('plays for a keyboard user who tabs to the card', () => {
    useCollection.mockReturnValue([exhibit('thermal', { clip: '/assets/lab/thermal-v1.mp4' })])
    const { container } = render(<LabTeaser blockId="lab" />)
    fireEvent.focus(screen.getByRole('link', { name: 'thermal title' }))
    expect(container.querySelector('video')).not.toBeNull()
  })

  it('never loads a clip under reduced motion, on a touch screen, or for a tap', () => {
    useCollection.mockReturnValue([exhibit('thermal', { clip: '/assets/lab/thermal-v1.mp4' })])

    device({ hover: true, reducedMotion: true })
    const first = render(<LabTeaser blockId="lab" />)
    fireEvent.pointerEnter(first.container.querySelector('li')!, { pointerType: 'mouse' })
    expect(first.container.querySelector('video')).toBeNull()
    first.unmount()

    device({ hover: false, reducedMotion: false })
    const second = render(<LabTeaser blockId="lab" />)
    fireEvent.focus(screen.getByRole('link', { name: 'thermal title' }))
    expect(second.container.querySelector('video')).toBeNull()
    second.unmount()

    device({ hover: true, reducedMotion: false })
    const third = render(<LabTeaser blockId="lab" />)
    fireEvent.pointerEnter(third.container.querySelector('li')!, { pointerType: 'touch' })
    expect(third.container.querySelector('video')).toBeNull()
  })
  describe('plate', () => {
    const withPlate = (plate: string, plateCaption?: string) => {
      const block = teaser()
      useBlock.mockReturnValue({
        ...block,
        content: { ...block.content, ...(plateCaption === undefined ? {} : { plateCaption }) },
        settings: { ...block.settings, plate },
      })
    }

    it('sits behind the heading, decorative, lazy and sized, with its caption', () => {
      withPlate('/assets/plates/lab-v1.webp', 'Generated image')
      useCollection.mockReturnValue([exhibit('thermal')])
      const { container } = render(<LabTeaser blockId="lab" />)
      const plate = container.querySelector<HTMLImageElement>('.lab-plate img')
      expect(plate?.getAttribute('src')).toBe('/assets/plates/lab-v1.webp')
      expect(plate?.getAttribute('alt')).toBe('')
      expect(plate?.getAttribute('loading')).toBe('lazy')
      expect(plate?.getAttribute('width')).toBeTruthy()
      expect(plate?.getAttribute('height')).toBeTruthy()
      expect(screen.getByText('Generated image').tagName).toBe('FIGCAPTION')
      // Covered, not removed: the canvas finds its place from the poster's box.
      expect(container.querySelector('[data-specimen-poster]')?.classList.contains('invisible')).toBe(true)
    })

    it('gives the drawn poster back when the image fails, before or after the page mounts', () => {
      withPlate('/assets/plates/lab-v1.webp', 'Generated image')
      useCollection.mockReturnValue([exhibit('thermal')])
      const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(false)
      const first = render(<LabTeaser blockId="lab" />)
      fireEvent.error(first.container.querySelector('.lab-plate img')!)
      expect(first.container.querySelector('.lab-plate')).toBeNull()
      expect(first.container.querySelector('[data-specimen-poster]')?.classList.contains('invisible')).toBe(false)
      first.unmount()

      complete.mockReturnValue(true)
      vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0)
      const second = render(<LabTeaser blockId="lab" />)
      expect(second.container.querySelector('.lab-plate')).toBeNull()
      expect(second.container.querySelector('[data-specimen-poster]')?.classList.contains('invisible')).toBe(false)
    })

    it('is not shown without a caption saying it is generated', () => {
      withPlate('/assets/plates/lab-v1.webp')
      useCollection.mockReturnValue([exhibit('thermal')])
      const { container } = render(<LabTeaser blockId="lab" />)
      expect(container.querySelector('.lab-plate')).toBeNull()
    })

    it('fades in only while it is still loading, and never stays hidden', () => {
      withPlate('/assets/plates/lab-v1.webp', 'Generated image')
      useCollection.mockReturnValue([exhibit('thermal')])
      const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(false)
      const { container } = render(<LabTeaser blockId="lab" />)
      const plate = container.querySelector<HTMLImageElement>('.lab-plate img')!
      expect(plate.classList.contains('plate--loading')).toBe(true)
      fireEvent.load(plate)
      expect(plate.classList.contains('plate--loading')).toBe(false)
      complete.mockRestore()
    })
  })

  describe('in the footer', () => {
    /** The footer card reads the address, to leave itself out of the Lab's own pages. */
    const inFooter = (path = '/work') =>
      render(<LabTeaser blockId="lab" chrome />, {
        wrapper: ({ children }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>,
      })

    it.each(['/lab', '/lab/', '/lab/globe'])('leaves itself out of the Lab’s own page %s', (path) => {
      useCollection.mockReturnValue([])
      expect(inFooter(path).container).toBeEmptyDOMElement()
    })

    it('is one plain link into the Lab, in the teaser\'s own words, over a still poster', () => {
      useCollection.mockReturnValue([exhibit('thermal'), exhibit('globe')])
      const { container } = inFooter()

      const link = screen.getByRole('link', { name: 'Open the Lab' })
      expect(link).toHaveAttribute('href', '/lab/')
      expect(screen.getAllByRole('link')).toHaveLength(1)
      expect(screen.getByText('Experiments.')).toBeInTheDocument()
      expect(screen.getByText('In their own app.')).toBeInTheDocument()
      // The poster is decoration, the exhibits stay in the Lab, and nothing loads a canvas.
      expect(container.querySelector('[data-specimen-poster]')).toHaveAttribute('aria-hidden', 'true')
      expect(screen.queryAllByRole('heading')).toHaveLength(0)
      expect(container.querySelector('img, video, canvas, .lab-specimen')).toBeNull()
    })

    it('needs no exhibit with a poster, since it shows none', () => {
      useCollection.mockReturnValue([])
      inFooter()
      expect(screen.getByRole('link', { name: 'Open the Lab' })).toBeInTheDocument()
    })

    it('takes the last four of the twelve columns on a wide screen, beside the footer\'s own', () => {
      useCollection.mockReturnValue([])
      const { container } = inFooter()
      expect(container.firstElementChild).toHaveClass('col-span-full', 'xl:col-span-4', 'xl:col-start-9', 'xl:row-start-1')
    })

    it('lays the poster and the words on the footer\'s own columns below that', () => {
      useCollection.mockReturnValue([])
      const { container } = inFooter()
      const card = container.firstElementChild as HTMLElement
      expect(card).toHaveClass('grid-cols-subgrid')
      const [poster, words] = Array.from(card.children)
      expect(poster).toHaveClass('sm:col-span-6', 'lg:col-span-4', 'xl:col-span-full')
      expect(words).toHaveClass('sm:col-span-6', 'lg:col-span-8', 'xl:col-span-full')
    })
  })
})

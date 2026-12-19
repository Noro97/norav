import { describe, expect, it } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import { workCards } from '../work'

const page = (slug: string, content: Record<string, unknown> | null) => ({
  slug,
  seo: {},
  blocks: content ? [{ id: slug, type: 'logistics', anchorId: null, content, settings: {} }] : [],
})

const snapshot = {
  pages: [
    page('demos/nexusroute', {
      title: 'NexusRoute',
      description: 'A logistics map.',
      techStack: [{ name: 'Leaflet' }, { name: 'GeoJSON' }],
    }),
    page('demos/empty', null),
    page('demos/untitled', { title: '  ', description: 'No name.' }),
  ],
} as unknown as Snapshot

const items = (...pages: string[]) => pages.map((page) => ({ page }))

describe('workCards', () => {
  it('reads a card from the first section of the page it opens', () => {
    expect(workCards(snapshot, items('demos/nexusroute'))).toEqual([
      { page: 'demos/nexusroute', title: 'NexusRoute', description: 'A logistics map.', stack: ['Leaflet', 'GeoJSON'] },
    ])
  })

  it('carries what the work is, and no field at all for a page that does not say', () => {
    const own = { pages: [...snapshot.pages, page('work/norav', { title: 'norav.dev', format: 'Personal project' })] } as unknown as Snapshot
    const [norav, demo] = workCards(own, items('work/norav', 'demos/nexusroute'))
    expect(norav?.format).toBe('Personal project')
    expect(demo).not.toHaveProperty('format')
  })

  it('leaves out a page that is not published, is empty, or has no title', () => {
    const cards = workCards(snapshot, items('work/nova-prism', 'demos/empty', 'demos/untitled', 'demos/nexusroute'))
    expect(cards.map((card) => card.page)).toEqual(['demos/nexusroute'])
  })

  it('carries the diagram a case study on its page names, from any of its sections', () => {
    const study = {
      slug: 'work/proof',
      seo: {},
      blocks: [
        { id: 'w', type: 'proof', anchorId: null, content: { title: 'Proof App' }, settings: {} },
        { id: 'c', type: 'case_study', anchorId: null, content: { title: 'How it works', diagram: 'judging-queue' }, settings: {} },
      ],
    }
    const withStudy = { pages: [...snapshot.pages, study] } as unknown as Snapshot
    const [proof, demo] = workCards(withStudy, items('work/proof', 'demos/nexusroute'))
    expect(proof?.diagram).toBe('judging-queue')
    expect(demo?.diagram).toBeUndefined()
  })

  it('lists a page once when the list names it twice, where it first comes', () => {
    const two = { pages: [...snapshot.pages, page('demos/omnigrid', { title: 'OmniGrid' })] } as unknown as Snapshot
    const cards = workCards(two, items('demos/nexusroute', 'demos/omnigrid', 'demos/nexusroute'))
    expect(cards.map((card) => card.page)).toEqual(['demos/nexusroute', 'demos/omnigrid'])
  })

  it('keeps the order the list gives', () => {
    const two = { pages: [...snapshot.pages, page('demos/omnigrid', { title: 'OmniGrid' })] } as unknown as Snapshot
    expect(workCards(two, items('demos/omnigrid', 'demos/nexusroute')).map((card) => card.title)).toEqual([
      'OmniGrid',
      'NexusRoute',
    ])
  })

  describe("a card's picture (S28)", () => {
    const LANDING = '/assets/case-studies/nova-prism/landing-v1.webp'
    const figure = (image: string, extra: Record<string, unknown> = {}) => ({ image, alt: 'What it shows', ...extra })
    const studyWith = (figures: unknown[]) =>
      ({
        pages: [
          {
            slug: 'work/nova-prism',
            seo: {},
            blocks: [
              { id: 's', type: 'case_study', anchorId: null, content: { title: 'Nova Prism', diagram: 'api-contract', figures }, settings: {} },
            ],
          },
        ],
      }) as unknown as Snapshot

    it("is the first figure of the page's case study, today's static path, when the item names none", () => {
      const [card] = workCards(studyWith([figure(LANDING), figure('/assets/b.webp')]), items('work/nova-prism'))
      expect(card?.picture).toEqual({ src: LANDING })
    })

    it('carries the size publish gave a library figure', () => {
      const [card] = workCards(studyWith([figure('https://store.test/a.webp', { width: 1600, height: 900 })]), items('work/nova-prism'))
      expect(card?.picture).toEqual({ src: 'https://store.test/a.webp', width: 1600, height: 900 })
    })

    it("is the item's own picture, with its size, ahead of the page's figure", () => {
      const own = { page: 'work/nova-prism', image: 'https://store.test/card.webp', width: 1200, height: 800 }
      const [card] = workCards(studyWith([figure(LANDING)]), [own])
      expect(card?.picture).toEqual({ src: 'https://store.test/card.webp', width: 1200, height: 800 })
    })

    it('is none for a page with no figure, so the card draws its diagram', () => {
      const [card] = workCards(studyWith([]), items('work/nova-prism'))
      expect(card?.picture).toBeUndefined()
      expect(card?.diagram).toBe('api-contract')
    })

    it('drops a size that is no whole number of pixels, since the site does not validate the snapshot again', () => {
      const [card] = workCards(studyWith([figure(LANDING, { width: '1600', height: -4 })]), items('work/nova-prism'))
      expect(card?.picture).toEqual({ src: LANDING })
    })

    describe('its focal point', () => {
      it("is the item's own, beside its image", () => {
        const own = { page: 'work/nova-prism', image: 'https://store.test/card.webp', imageFocus: '30% 20%' }
        const [card] = workCards(studyWith([figure(LANDING)]), [own])
        expect(card?.picture).toEqual({ src: 'https://store.test/card.webp', focus: '30% 20%' })
      })

      it("is the figure's own, when the card falls back to the page's first figure", () => {
        const [card] = workCards(studyWith([figure(LANDING, { imageFocus: '10% 90%', width: 1600, height: 900 })]), items('work/nova-prism'))
        expect(card?.picture).toEqual({ src: LANDING, width: 1600, height: 900, focus: '10% 90%' })
      })

      it("is not the figure's when the item names its own picture", () => {
        const own = { page: 'work/nova-prism', image: 'https://store.test/card.webp' }
        const [card] = workCards(studyWith([figure(LANDING, { imageFocus: '10% 90%' })]), [own])
        expect(card?.picture).toEqual({ src: 'https://store.test/card.webp' })
      })

      it('is left out when the image has none, so the card crops as it did', () => {
        const [card] = workCards(studyWith([figure(LANDING)]), items('work/nova-prism'))
        expect(card?.picture).not.toHaveProperty('focus')
      })

      it.each(['center', '120% 50%', '50.5% 50%', 50, null, '50% 50%; x: y'])('drops %j, since the site does not validate the snapshot again', (bad) => {
        const own = { page: 'work/nova-prism', image: 'https://store.test/card.webp', imageFocus: bad }
        const [card] = workCards(studyWith([]), [own])
        expect(card?.picture).toEqual({ src: 'https://store.test/card.webp' })
      })

      it('is not a picture on its own', () => {
        const [card] = workCards(studyWith([]), [{ page: 'work/nova-prism', imageFocus: '30% 20%' }])
        expect(card?.picture).toBeUndefined()
      })
    })
  })
})

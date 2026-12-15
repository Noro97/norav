import { describe, expect, it } from 'vitest'
import type { Snapshot, SnapshotPage } from '@norav/content-schema'
import { danglingReferences } from '../publish-pages'
import type { PublicationPayload } from '../publish'

const GLOBE = '11111111-1111-4111-8111-111111111111'
const GONE = '22222222-2222-4222-8222-222222222222'

const card = (id: string, href: string) => ({
  ref: `page:${id}`,
  kind: 'page',
  title: 'A card',
  text: '',
  href,
  image: '',
})

const page = (slug: string, content: Record<string, unknown> = {}): SnapshotPage =>
  ({ slug, blocks: [{ id: `${slug}-block`, type: 'composer', content, settings: {} }] }) as unknown as SnapshotPage

const doc = (pages: SnapshotPage[]): Snapshot => ({ pages, collections: {} }) as unknown as Snapshot

const slugById = new Map([
  [GLOBE, 'lab/globe'],
  [GONE, 'old-page'],
])

describe('danglingReferences', () => {
  it('takes a Russian card that points at a Lab page, which only English carries, as pointing at the site', () => {
    const payload: PublicationPayload = {
      locales: {
        en: doc([page('home', { cards: [card(GLOBE, '/lab/globe')] }), page('lab/globe')]),
        ru: doc([page('home', { cards: [card(GLOBE, '/lab/globe')] })]),
      },
    }
    expect(danglingReferences(payload, slugById)).toEqual([])
  })

  it('still reports a card whose page this publish takes off the site, in every language', () => {
    const payload: PublicationPayload = {
      locales: {
        en: doc([page('home', { cards: [card(GONE, '/old-page')] })]),
        ru: doc([page('home', { cards: [card(GONE, '/ru/old-page')] })]),
      },
    }
    expect(danglingReferences(payload, slugById).map((problem) => problem.locale)).toEqual(['en', 'ru'])
  })

  it('still reports a Russian card that points at a Lab page English no longer has', () => {
    const payload: PublicationPayload = {
      locales: {
        en: doc([page('home')]),
        ru: doc([page('home', { cards: [card(GLOBE, '/lab/globe')] })]),
      },
    }
    expect(danglingReferences(payload, slugById).map((problem) => problem.locale)).toEqual(['ru'])
  })
})

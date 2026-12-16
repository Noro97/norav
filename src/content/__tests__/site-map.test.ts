import { describe, expect, it } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import { nearestPage, siteMap, type MapNode } from '../site-map'
import en from '../snapshot.en.json'
import ru from '../snapshot.ru.json'

const block = (type: string, content: Record<string, unknown> = {}) => ({ id: type, type, anchorId: null, content, settings: {} })
const page = (slug: string, title: string | undefined, blocks = [block('about')]) => ({
  slug,
  seo: title ? { en: { title }, ru: { title: `(ru) ${title}` } } : {},
  blocks,
})
const listing = (...pages: string[]) => block('work_index', { items: pages.map((slug) => ({ page: slug })) })

const snapshot = (pages: ReturnType<typeof page>[], posts: { slug: string; title: string }[] = []) =>
  ({ pages, collections: { posts: posts.map((post) => ({ id: post.slug, slug: post.slug, data: { title: post.title } })) } }) as unknown as Snapshot

const shape = (node: MapNode): unknown => [node.slug, node.children.map(shape)]
const flat = (node: MapNode): MapNode[] => [node, ...node.children.flatMap(flat)]

describe('siteMap', () => {
  const pages = [
    page('home', 'Norayr Avetisyan — Senior Fullstack Engineer', [block('hero'), listing('work/proof', 'demos/omnigrid')]),
    page('about', 'About — Norayr Avetisyan'),
    page('demos/omnigrid', 'OmniGrid — data grid demo'),
    page('site', undefined, [block('site_footer')]),
    page('work', 'Work — Norayr Avetisyan', [listing('work/proof', 'demos/omnigrid')]),
    page('work/proof', 'Proof App — a Telegram fitness app I built alone'),
    page('drafts', 'Drafts — empty', []),
  ]

  it("hangs each page under its nearest published ancestor, else the page whose work list names it, else home", () => {
    const root = siteMap(snapshot(pages), 'en', ['work', 'about'])!
    expect(shape(root)).toEqual(['home', [['work', [['work/proof', []], ['demos/omnigrid', []]]], ['about', []]]])
  })

  it("names each page by its title's first part, and links it in the page's language", () => {
    const root = siteMap(snapshot(pages), 'ru', [])!
    const proof = flat(root).find((node) => node.slug === 'work/proof')!
    expect(root.label).toBe('(ru) Norayr Avetisyan')
    expect(root.href).toBe('/ru')
    expect(proof).toMatchObject({ label: '(ru) Proof App', href: '/ru/work/proof' })
  })

  it('leaves out the chrome page and a page with nothing on it, except in preview', () => {
    expect(flat(siteMap(snapshot(pages), 'en', [])!).map((node) => node.slug)).not.toContain('drafts')
    expect(flat(siteMap(snapshot(pages), 'en', [])!).map((node) => node.slug)).not.toContain('site')
    expect(flat(siteMap(snapshot(pages), 'en', [], true)!).map((node) => node.slug)).toContain('drafts')
  })

  it('puts each post under the Writing page', () => {
    const root = siteMap(snapshot([...pages, page('writing', 'Writing — Norayr Avetisyan')], [{ slug: 'baked', title: 'Baked content' }]), 'en', [])!
    const writing = root.children.find((node) => node.slug === 'writing')!
    expect(writing.children).toEqual([{ slug: 'writing/baked', label: 'Baked content', href: '/writing/baked', children: [] }])
  })

  it('hangs pages that only list each other under home rather than in a loop', () => {
    const loop = [page('home', 'Home'), page('a', 'A', [listing('b')]), page('b', 'B', [listing('a')])]
    expect(shape(siteMap(snapshot(loop), 'en', [])!)).toEqual(['home', [['b', []], ['a', []]]])
  })

  it('keeps a page its own sub-page lists, under its own parent, so neither drops out', () => {
    const pages = [page('home', 'Home'), page('y', 'Y'), page('y/z', 'Z', [listing('y')])]
    expect(shape(siteMap(snapshot(pages), 'en', [])!)).toEqual(['home', [['y', [['y/z', []]]]]])
  })

  it('has no map without a home page', () => {
    expect(siteMap(snapshot([page('about', 'About')]), 'en', [])).toBeUndefined()
  })

  it('maps every published page of both baked snapshots', () => {
    for (const [locale, copy] of [['en', en], ['ru', ru]] as const) {
      const slugs = flat(siteMap(copy as unknown as Snapshot, locale, ['work', 'about', 'contact'])!).map((node) => node.slug)
      expect(slugs).toEqual(expect.arrayContaining(['home', 'work', 'work/yerkir', 'demos/nexusroute', 'about', 'contact', 'writing/baked-content']))
      expect(slugs).not.toContain('site')
    }
  })
})

describe('nearestPage', () => {
  const root = siteMap(
    snapshot([
      page('home', 'Home', [listing('work/proof', 'demos/omnigrid')]),
      page('work', 'Work', [listing('work/proof', 'demos/omnigrid')]),
      page('work/proof', 'Proof App'),
      page('work/nova-prism', 'Nova Prism'),
      page('demos/omnigrid', 'OmniGrid'),
      page('about', 'About'),
    ]),
    'en',
    [],
  )!

  it('finds the page a typo meant', () => {
    expect(nearestPage(root, '/work/prooof').slug).toBe('work/proof')
    expect(nearestPage(root, '/demos/omni-grid').slug).toBe('demos/omnigrid')
    expect(nearestPage(root, '/abuot').slug).toBe('about')
    expect(nearestPage(root, '/ru/work/nova_prism').slug).toBe('work/nova-prism')
  })

  it("falls back to the deepest page the address starts with, then home, when nothing is close", () => {
    expect(nearestPage(root, '/work/an-old-case-study-that-was-removed').slug).toBe('work')
    expect(nearestPage(root, '/wp-admin/install.php').slug).toBe('home')
  })

  it('ignores case and a trailing slash', () => {
    expect(nearestPage(root, '/Work/Proof/').slug).toBe('work/proof')
  })
})

import { describe, expect, it } from 'vitest'
import { SHELL_PAGE, contentChunkName, isSummary, splitSnapshot, summarizePage } from '../content-split'
import type { Snapshot, SnapshotBlock, SnapshotPage } from '../snapshot'

const block = (id: string, type: string, content: Record<string, unknown>, anchorId: string | null = null): SnapshotBlock => ({
  id,
  type,
  anchorId,
  content,
  settings: { tone: 'dark' },
})

const study: SnapshotPage = {
  slug: 'work/yerkir',
  seo: { ru: { title: 'Еркир', description: 'Длинное описание', ogImage: '/og.png' }, en: { title: 'Yerkir', description: 'Long' } },
  canonical: '/ru/work/yerkir',
  blocks: [
    block('a', 'case_study', {
      title: 'Еркир',
      description: 'Платформа',
      format: 'Контракт',
      techStack: [{ name: 'React', note: 'UI' }, { name: 'Go' }],
      body: 'Много текста',
      diagram: 'yerkir-flow',
      figures: [{ image: '' }, { image: '/shot.png', imageFocus: 'top', width: 1440, height: 900, caption: 'Экран' }, { image: '/second.png' }],
    }, 'study'),
    block('b', 'process', { title: 'Как', steps: [{ title: 'Шаг' }] }),
  ],
}
const home: SnapshotPage = {
  slug: 'home',
  seo: { ru: { title: 'Главная' } },
  blocks: [block('h', 'hero', { title: 'Привет', body: 'Текст' }), block('w', 'work_index', { title: 'Работы', items: [{ page: 'work/yerkir', image: '/card.png' }] }, 'work')],
}
const site: SnapshotPage = { slug: SHELL_PAGE, seo: {}, blocks: [block('f', 'site_footer', { note: 'Подвал' })] }
const empty: SnapshotPage = { slug: 'writing', seo: { ru: { title: 'Тексты' } }, blocks: [] }

const snapshot: Snapshot = {
  version: 57,
  publishedAt: '2026-12-16T00:00:00.000Z',
  checksum: 'abc',
  locale: 'ru',
  settings: { profile: { name: 'Норайр' } },
  pages: [home, site, study, empty],
  collections: { posts: [{ id: 'p', slug: 'first', data: { title: 'Пост' } }] },
}

describe('splitSnapshot', () => {
  const { shell, pages } = splitSnapshot(snapshot)

  it('keeps settings, collections and the chrome whole, and every page in its place', () => {
    expect(shell.settings).toBe(snapshot.settings)
    expect(shell.collections).toBe(snapshot.collections)
    expect(shell.version).toBe(57)
    expect(shell.pages.map((page) => page.slug)).toEqual(['home', SHELL_PAGE, 'work/yerkir', 'writing'])
    expect(shell.pages[1]).toBe(site)
  })

  it('leaves a page with no sections whole: it has nothing to load', () => {
    expect(shell.pages[3]).toBe(empty)
    expect(isSummary(shell.pages[3])).toBe(false)
  })

  it('gives each other page its own chunk, whole and in order', () => {
    expect(pages).toEqual([home, study])
    expect(isSummary(shell.pages[0])).toBe(true)
    expect(isSummary(shell.pages[2])).toBe(true)
  })

  it('leaves the snapshot as it was', () => {
    expect(snapshot.pages).toEqual([home, site, study, empty])
    expect(study.blocks[0]!.content.body).toBe('Много текста')
  })
})

describe('summarizePage', () => {
  const summary = summarizePage(study, 'ru')

  it('keeps the address, the search title in its language and English, and what the page says about itself', () => {
    expect(summary).toMatchObject({ slug: 'work/yerkir', canonical: '/ru/work/yerkir', summary: true })
    expect(summary.seo).toEqual({ ru: { title: 'Еркир' }, en: { title: 'Yerkir' } })
  })

  it("keeps the card a work list draws: the opening's title, description, format and stack, the diagram and the first picture", () => {
    expect(summary.blocks[0]).toEqual({
      type: 'case_study',
      anchorId: 'study',
      content: {
        title: 'Еркир',
        description: 'Платформа',
        format: 'Контракт',
        techStack: [{ name: 'React' }, { name: 'Go' }],
        diagram: 'yerkir-flow',
        figures: [{ image: '/shot.png', imageFocus: 'top', width: 1440, height: 900 }],
      },
    })
  })

  it('keeps only the type and anchor of a later section, with no id or settings', () => {
    expect(summary.blocks[1]).toEqual({ type: 'process', anchorId: null, content: {} })
  })

  it('keeps the pages a work list names, and nothing else of its rows', () => {
    const blocks = summarizePage(home, 'ru').blocks
    expect(blocks[1]).toEqual({ type: 'work_index', anchorId: 'work', content: { items: [{ page: 'work/yerkir' }] } })
    expect(blocks[0]!.content).toEqual({ title: 'Привет' })
  })

  it('takes only English search titles in English', () => {
    expect(summarizePage(study, 'en').seo).toEqual({ en: { title: 'Yerkir' } })
  })
})

describe('contentChunkName', () => {
  it("names a language's shell and each page's chunk", () => {
    expect(contentChunkName('ru')).toBe('content.ru')
    expect(contentChunkName('ru', 'work/yerkir')).toBe('content.ru.work.yerkir')
    expect(contentChunkName('en', 'home')).toBe('content.en.home')
  })
})

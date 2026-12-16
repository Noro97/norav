import { describe, expect, it } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import { splitSnapshot } from '@norav/content-schema/content-split'
import { resolveSlug } from '../address'
import { resolveTarget } from '../navigation'
import { siteMap } from '../site-map'
import { workCards, type WorkItem } from '../work'
import en from '../snapshot.en.json'
import ru from '../snapshot.ru.json'

/**
 * A page reads other pages from the shell, where they are summaries (content-split.ts). Each
 * question one page asks of another has to get the answer the whole snapshot gives.
 */
const anchors = (snapshot: Snapshot) =>
  new Map(snapshot.pages.flatMap((page) => page.blocks.filter((block) => block.anchorId).map((block) => [block.anchorId!, page.slug])))

describe.each([
  ['en', en as unknown as Snapshot],
  ['ru', ru as unknown as Snapshot],
] as const)('the %s shell', (locale, whole) => {
  const { shell } = splitSnapshot(whole)

  it('draws the same card for every page a work list names', () => {
    const lists = whole.pages.flatMap((page) =>
      page.blocks.filter((block) => block.type === 'work_index').map((block) => (block.content.items ?? []) as WorkItem[]),
    )
    expect(lists.length).toBeGreaterThan(0)
    for (const items of lists) expect(workCards(shell, items)).toEqual(workCards(whole, items))
  })

  it("draws the same map on the not-found page, the published one and the preview's", () => {
    const menu = ['home', 'work', 'about', 'contact']
    expect(siteMap(shell, locale, menu)).toEqual(siteMap(whole, locale, menu))
    expect(siteMap(shell, locale, menu, true)).toEqual(siteMap(whole, locale, menu, true))
  })

  it('knows every anchor, and where each menu item leads', () => {
    expect(anchors(shell)).toEqual(anchors(whole))
    for (const page of whole.pages) {
      for (const anchor of ['work', 'contact', 'missing']) {
        expect(resolveTarget(shell.pages, page.slug, anchor, anchors(shell))).toBe(resolveTarget(whole.pages, page.slug, anchor, anchors(whole)))
      }
    }
  })

  it('finds the same pages and posts, and nothing where there is nothing', () => {
    const posts = (whole.collections.posts ?? []).map((post) => `writing/${post.slug}`)
    expect(posts.length).toBeGreaterThan(0)
    for (const slug of [...whole.pages.map((page) => page.slug), ...posts, 'nowhere', 'writing/nowhere']) {
      for (const isPreview of [false, true]) expect(resolveSlug(shell, slug, isPreview)).toEqual(resolveSlug(whole, slug, isPreview))
    }
    expect(resolveSlug(shell, 'work/yerkir', false).exists).toBe(true)
  })
})

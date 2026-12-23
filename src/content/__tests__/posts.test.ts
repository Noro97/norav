import { describe, expect, it } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import { COVER_HEIGHT, COVER_WIDTH, postCoverOf, postDate, postSeo } from '../post-view'
import { postAt, postsOf, type Post } from '../posts'

const snapshot = {
  version: 1,
  publishedAt: '2026-10-02T08:00:00.000Z',
  checksum: '',
  locale: 'ru',
  settings: {},
  pages: [],
  collections: {
    posts: [
      {
        id: '1',
        slug: 'content-pipelines',
        data: { title: 'Content pipelines', bodyHtml: '<p>Hi</p>', lang: 'en', tags: [], readingMinutes: 1 },
      },
    ],
  },
} as unknown as Snapshot

describe('posts', () => {
  it('reads the collection the publish step writes', () => {
    expect(postsOf(snapshot).map((post) => [post.slug, post.title, post.lang])).toEqual([
      ['content-pipelines', 'Content pipelines', 'en'],
    ])
  })

  it('answers /writing/<slug> and nothing else', () => {
    expect(postAt(snapshot, 'writing/content-pipelines')?.title).toBe('Content pipelines')
    expect(postAt(snapshot, 'writing')).toBeUndefined()
    expect(postAt(snapshot, 'writing/missing')).toBeUndefined()
    expect(postAt(snapshot, 'writing/content-pipelines/extra')).toBeUndefined()
    expect(postAt(snapshot, 'work/content-pipelines')).toBeUndefined()
  })

  it('treats a snapshot published before posts existed as having none', () => {
    expect(postsOf({ ...snapshot, collections: {} } as Snapshot)).toEqual([])
  })
})

const post: Post = {
  slug: 'baked-content',
  title: 'Why this site bakes its content into the build',
  excerpt: 'What that bought, and what it costs.',
  bodyHtml: '<p>Text.</p>',
  cover: '',
  tags: [],
  publishedAt: '2026-11-28T12:00:00.000Z',
  readingMinutes: 5,
  seo: {},
  lang: 'en',
}

describe('postDate', () => {
  it('reads the day in UTC, so the prerendered page and a reader in any time zone agree (S30)', () => {
    const was = process.env.TZ
    process.env.TZ = 'Asia/Yerevan'
    try {
      expect(postDate('2026-11-28T21:00:00.000Z', 'en')).toBe('28 November 2026')
      expect(postDate('2026-11-30T21:00:00.000Z', 'en', 'short')).toBe('Nov 2026')
    } finally {
      if (was === undefined) delete process.env.TZ
      else process.env.TZ = was
    }
  })
})

describe('postSeo', () => {
  it('gives a post with no cover a drawn card, with the post title on it', () => {
    expect(postSeo(post, 'Norayr Avetisyan', 'https://norav.dev')).toEqual({
      title: 'Why this site bakes its content into the build — Norayr Avetisyan',
      description: 'What that bought, and what it costs.',
      image: 'https://norav.dev/og/writing/baked-content.png',
      imageAlt: 'Why this site bakes its content into the build',
      card: '/og/writing/baked-content.png',
      cardTitle: 'Why this site bakes its content into the build',
    })
  })

  it('uses a cover when there is one, and draws nothing', () => {
    const seo = postSeo({ ...post, cover: '/assets/cover.webp' }, 'Norayr Avetisyan', 'https://norav.dev')
    expect(seo.image).toBe('https://norav.dev/assets/cover.webp')
    expect(seo.card).toBeUndefined()
  })

  it('prefers what the post says about itself', () => {
    const seo = postSeo({ ...post, seo: { title: 'Own title', description: 'Own description' } }, 'N', 'https://norav.dev')
    expect(seo.title).toBe('Own title')
    expect(seo.description).toBe('Own description')
  })
})

describe('postCoverOf', () => {
  it('draws a cover for a post with none, at a path that changes with its body', () => {
    const cover = postCoverOf(post)
    expect(cover).toEqual({ src: expect.stringMatching(/^\/covers\/writing\/baked-content\.[0-9a-f]{8}\.svg$/), width: COVER_WIDTH, height: COVER_HEIGHT })
    expect(postCoverOf({ ...post, title: 'Another title' }).src).toBe(cover.src)
    expect(postCoverOf({ ...post, bodyHtml: '<p>Other text.</p>' }).src).not.toBe(cover.src)
  })

  it('keeps a Russian post’s cover apart, and an English one shown under /ru on the English file', () => {
    expect(postCoverOf({ ...post, lang: 'ru' }).src).toMatch(/^\/covers\/ru\/writing\/baked-content\./)
  })

  it('carries the focal point published beside a cover, and drops one that is not well formed', () => {
    const cover = 'https://cdn.example/cover.webp'
    expect(postCoverOf({ ...post, cover, coverFocus: '50% 10%' })).toEqual({ src: cover, focus: '50% 10%' })
    expect(postCoverOf({ ...post, cover, coverFocus: 'top' })).toEqual({ src: cover })
    expect(postCoverOf({ ...post, coverFocus: '50% 10%' })).not.toHaveProperty('focus')
  })

  it('shows a cover uploaded in the CMS as it is', () => {
    expect(postCoverOf({ ...post, cover: 'https://cdn.example/cover.webp' })).toEqual({ src: 'https://cdn.example/cover.webp' })
  })
})

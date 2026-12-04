import type { Snapshot } from '@norav/content-schema'
import { describe, expect, it } from 'vitest'
import { rendersHere, resolveSlug } from '../address'

const block = { id: 'b', type: 'hero', anchorId: null, content: {}, settings: {} }
const snapshot = {
  locale: 'en',
  pages: [
    { slug: 'home', blocks: [block] },
    { slug: 'about', blocks: [block] },
    { slug: 'writing', blocks: [block] },
    { slug: 'drafts', blocks: [] },
  ],
  collections: { posts: [{ id: 'p', slug: 'baked-content', data: { title: 'Baked', publishedAt: '2026-11-28T09:00:00Z' } }] },
} as unknown as Snapshot

describe('resolveSlug', () => {
  it('finds a page with sections, and a post under Writing', () => {
    expect(resolveSlug(snapshot, 'about', false).exists).toBe(true)
    expect(resolveSlug(snapshot, 'writing/baked-content', false).post?.slug).toBe('baked-content')
  })

  it('treats a page with no sections as missing, except in preview', () => {
    expect(resolveSlug(snapshot, 'drafts', false).exists).toBe(false)
    expect(resolveSlug(snapshot, 'drafts', true).exists).toBe(true)
  })
})

describe('rendersHere', () => {
  const here = (path: string, locale: 'en' | 'ru' = 'en', preview = false) => rendersHere(path, snapshot, locale, preview)

  it('takes a page or a post this app holds, in its language, with or without a trailing slash', () => {
    expect(here('/')).toBe(true)
    expect(here('/about')).toBe(true)
    expect(here('/about/')).toBe(true)
    expect(here('/writing/baked-content')).toBe(true)
    expect(here('/ru/about', 'ru')).toBe(true)
    expect(here('/ru', 'ru')).toBe(true)
    expect(here('/ru/', 'ru')).toBe(true)
  })

  it('leaves an address under a post, which names nothing', () => {
    expect(here('/writing/baked-content/extra')).toBe(false)
  })

  it("leaves what only the server answers: the Lab's rewrite, the CV's redirect", () => {
    expect(here('/lab/')).toBe(false)
    expect(here('/lab')).toBe(false)
    expect(here('/cv')).toBe(false)
  })

  it("leaves the other language, whose copy this page hasn't loaded", () => {
    expect(here('/ru/about')).toBe(false)
    expect(here('/about', 'ru')).toBe(false)
  })

  it('leaves a page with no sections to the server, which answers 404, except in preview', () => {
    expect(here('/drafts')).toBe(false)
    expect(here('/drafts', 'en', true)).toBe(true)
  })
})

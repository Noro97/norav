import { describe, expect, it } from 'vitest'
// The generator is a build script rather than site code: it runs in `prebuild`,
// after the snapshot is baked and before vite sees it. Its address logic is
// tested here, next to the routing it has to agree with.
import { readFileSync } from 'node:fs'
import { addressOf, buildSitemap, LOCALES, redirectedBy, SITE } from '../../../scripts/generate-sitemap.mjs'
import { SITE as SITE_IN_THE_APP } from '../PageHead'
import { hrefFor } from '../routing'

const snapshot = {
  publishedAt: '2026-09-01T09:43:21.936Z',
  pages: [
    { slug: 'home', blocks: [{ type: 'hero' }] },
    { slug: 'about', blocks: [{ type: 'about' }] },
    { slug: 'work/merch', blocks: [{ type: 'proof' }] },
    { slug: 'work/proof', blocks: [] },
    { slug: 'site', blocks: [{ type: 'terminal_footer' }] },
  ],
}

describe('addressOf', () => {
  it('agrees with the site’s own routing', () => {
    // Two copies of one rule is the failure mode worth a test: the day someone
    // changes the language prefix, the sitemap must not go on publishing the
    // addresses it used to have.
    for (const slug of ['home', 'about', 'work/merch']) {
      for (const locale of LOCALES) {
        expect(addressOf(slug, locale)).toBe(hrefFor(slug, locale))
      }
    }
  })
})

describe('buildSitemap', () => {
  const xml = buildSitemap(snapshot, SITE)

  it('lists every page in every language', () => {
    expect(xml).toContain(`<loc>${SITE}/</loc>`)
    expect(xml).toContain(`<loc>${SITE}/ru</loc>`)
    expect(xml).toContain(`<loc>${SITE}/about</loc>`)
    expect(xml).toContain(`<loc>${SITE}/ru/about</loc>`)
    expect(xml).toContain(`<loc>${SITE}/work/merch</loc>`)
    expect(xml).toContain(`<loc>${SITE}/ru/work/merch</loc>`)
  })

  it('leaves out a page that has no sections', () => {
    // A published page with nothing on it renders as NotFound, so listing it
    // would be asking a search engine to index a 404.
    expect(xml).not.toContain('work/proof')
  })

  it('leaves out the site page', () => {
    // `site` is the chrome — its blocks render below every page. It answers at
    // /site, but as an address of its own it is a footer with no page above it.
    expect(xml).not.toContain(`<loc>${SITE}/site</loc>`)
  })

  it('points each address at its translation', () => {
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="en" href="${SITE}/about"/>`)
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="ru" href="${SITE}/ru/about"/>`)
    // x-default is what a search engine shows a reader whose language matches
    // neither — English, the language the site answers on without a prefix.
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/about"/>`)
  })

  it('dates the map from the publication it was built from', () => {
    expect(xml).toContain('<lastmod>2026-09-01</lastmod>')
    expect(xml).not.toContain('2026-03-31')
  })

  it('is one urlset', () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(xml.match(/<urlset/g)).toHaveLength(1)
    expect(xml.match(/<url>/g)).toHaveLength(6)
  })
})

describe('buildSitemap with pages that keep themselves out', () => {
  const xml = buildSitemap(
    {
      publishedAt: '2026-09-01T09:43:21.936Z',
      pages: [
        { slug: 'home', blocks: [{}] },
        { slug: 'hidden', blocks: [{}], sitemap: false },
        { slug: 'private', blocks: [{}], noindex: true },
        { slug: 'moved', blocks: [{}], canonical: '/home' },
        { slug: 'away', blocks: [{}], canonical: 'https://example.com/away' },
      ],
    },
    SITE,
  )

  it('leaves out a page marked out of the map, one that asks search to skip it, and one counted as another address', () => {
    for (const slug of ['hidden', 'private', 'moved', 'away']) expect(xml).not.toContain(`/${slug}<`)
    expect(xml.match(/<url>/g)).toHaveLength(2)
  })

  it('keeps every other page', () => {
    expect(xml).toContain(`<loc>${SITE}/</loc>`)
  })

  it('keeps a page that says `sitemap` is true or says nothing', () => {
    const kept = buildSitemap({ pages: [{ slug: 'about', blocks: [{}], sitemap: true, noindex: false }] }, SITE)
    expect(kept).toContain(`<loc>${SITE}/about</loc>`)
  })
})

describe('redirectedBy', () => {
  it('reads a source that takes a trailing slash too as the address without one', () => {
    const redirects = [{ source: '/lab/globe{/}?' }]
    expect(redirectedBy(redirects, '/lab/globe')).toBe(true)
    expect(redirectedBy(redirects, '/lab/globes')).toBe(false)
  })
})

describe('buildSitemap with the Lab, whose Russian addresses vercel.json redirects', () => {
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as { redirects: { source: string }[] }
  const xml = buildSitemap(
    {
      publishedAt: '2026-12-15T00:00:00.000Z',
      pages: [
        { slug: 'home', blocks: [{}] },
        { slug: 'lab', blocks: [{}] },
        { slug: 'lab/thermal', blocks: [{}] },
      ],
    },
    SITE,
    LOCALES,
    {},
    vercel.redirects,
  )

  it('lists the Lab and its exhibits in English only, with no Russian alternate', () => {
    expect(xml).toContain(`<loc>${SITE}/lab</loc>`)
    expect(xml).toContain(`<loc>${SITE}/lab/thermal</loc>`)
    expect(xml).not.toContain('/ru/lab')
    expect(xml).toContain(`<loc>${SITE}/ru</loc>`)
  })

  it('reads a redirect source as vercel.json does', () => {
    const redirects = [{ source: '/ru/lab' }, { source: '/ru/lab/(.*)' }, { source: '/old/:path*' }]
    for (const path of ['/ru/lab', '/ru/lab/thermal', '/old', '/old/a/b']) expect(redirectedBy(redirects, path), path).toBe(true)
    for (const path of ['/lab', '/lab/thermal', '/ru/laboratory', '/older']) expect(redirectedBy(redirects, path), path).toBe(false)
  })
})

describe('the site’s address', () => {
  it('is the same one the app publishes', () => {
    // The bug this file exists beside was a copied origin going stale: robots
    // and the sitemap pointed at a domain that had stopped resolving while the
    // app pointed at the live one. Copies are fine; unguarded copies are not.
    expect(SITE).toBe(SITE_IN_THE_APP)
  })

  it('is the one robots.txt sends a crawler to', () => {
    expect(readFileSync('public/robots.txt', 'utf8')).toContain(`Sitemap: ${SITE}/sitemap.xml`)
  })
})

describe('addresses that need encoding', () => {
  const xml = buildSitemap(
    { publishedAt: '2026-09-01T00:00:00.000Z', pages: [{ slug: 'work/новый-кейс', blocks: [{}] }] },
    SITE,
  )

  it('percent-encodes a slug the CMS allows but the protocol does not', () => {
    expect(xml).toContain(`<loc>${SITE}/work/%D0%BD%D0%BE%D0%B2%D1%8B%D0%B9-%D0%BA%D0%B5%D0%B9%D1%81</loc>`)
    expect(xml).not.toContain('новый-кейс')
  })

  it('does not double the separator when the origin carries a slash', () => {
    const trailing = buildSitemap(
      { publishedAt: '2026-09-01T00:00:00.000Z', pages: [{ slug: 'about', blocks: [{}] }] },
      `${SITE}/`,
    )
    expect(trailing).toContain(`<loc>${SITE}/about</loc>`)
    expect(trailing).not.toContain('//about')
  })
})

describe('buildSitemap with posts', () => {
  const xml = buildSitemap(
    {
      ...snapshot,
      collections: {
        posts: [{ slug: 'content-pipelines', data: { publishedAt: '2026-10-02T08:00:00.000Z' } }],
      },
    },
    SITE,
  )

  it('lists each post under the Writing page, in every language, with its own date', () => {
    expect(xml).toContain(`<loc>${SITE}/writing/content-pipelines</loc>`)
    expect(xml).toContain(`<loc>${SITE}/ru/writing/content-pipelines</loc>`)
    const entry = xml.split('<url>').find((block) => block.includes('<loc>https://norav.dev/writing/content-pipelines</loc>'))
    expect(entry).toContain('<lastmod>2026-10-02</lastmod>')
  })
})

describe('buildSitemap with a post not yet translated', () => {
  const xml = buildSitemap(
    {
      ...snapshot,
      collections: { posts: [{ slug: 'baked-content', data: { publishedAt: '2026-11-28T09:00:00.000Z' } }] },
    },
    SITE,
    ['en', 'ru'],
    { 'baked-content': ['en'] },
  )

  it('lists it only in the language it is written in, and claims no other', () => {
    expect(xml).toContain(`<loc>${SITE}/writing/baked-content</loc>`)
    expect(xml).not.toContain(`${SITE}/ru/writing/baked-content`)
  })

  it('still lists every page in every language', () => {
    expect(xml).toContain(`<loc>${SITE}/ru</loc>`)
  })
})


import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  codeWithSnapshot,
  contentChunk,
  contentOverBudget,
  entryAssets,
  measure,
  measureContent,
  overBudget,
  refreshesFromCms,
} from '../../../scripts/check-bundle-size.mjs'

const INDEX = `<!doctype html><html><head>
  <script type="application/ld+json">{"@type":"Person"}</script>
  <link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet" />
  <link rel="icon" href="/assets/img/logo-new.svg" />
  <script type="module" crossorigin src="/assets/index-a.js"></script>
  <link rel="modulepreload" crossorigin href="/assets/motion-b.js">
  <link rel="stylesheet" crossorigin href="/assets/index-c.css">
  <link rel="modulepreload" crossorigin href="/assets/content.en-AAAAAAAA.js">
  <link rel="modulepreload" crossorigin href="/assets/content.en.home-BBBBBBBB.js">
</head></html>`

const dirs: string[] = []
function distWith(html: string, files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'bundle-size-'))
  dirs.push(dir)
  mkdirSync(join(dir, 'assets'))
  writeFileSync(join(dir, 'index.html'), html)
  for (const [path, body] of Object.entries(files)) writeFileSync(join(dir, path), body)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('entryAssets', () => {
  it('counts the entry script, its preloads and local stylesheets, and nothing else', () => {
    expect(entryAssets(INDEX)).toEqual({
      js: ['/assets/index-a.js', '/assets/motion-b.js'],
      css: ['/assets/index-c.css'],
      content: ['/assets/content.en-AAAAAAAA.js', '/assets/content.en.home-BBBBBBBB.js'],
    })
  })

  it("leaves out a disabled stylesheet, which the browser doesn't fetch", () => {
    const html = INDEX.replace('href="/assets/index-c.css">', 'href="/assets/index-c.css" disabled>')
    expect(entryAssets(html).css).toEqual([])
  })

  it('keeps a chunk that only starts with "content" in the code', () => {
    const html = '<script type="module" src="/assets/index-a.js"></script><link rel="modulepreload" href="/assets/content-f.js">'
    expect(entryAssets(html)).toEqual({ js: ['/assets/index-a.js', '/assets/content-f.js'], css: [], content: [] })
  })
})

describe('measure', () => {
  it('adds up the files index.html loads, leaving out lazy chunks', () => {
    const dist = distWith(INDEX, {
      'assets/index-a.js': 'a'.repeat(1000),
      'assets/motion-b.js': 'b'.repeat(500),
      'assets/lazy-d.js': 'd'.repeat(9000),
      'assets/index-c.css': 'c'.repeat(200),
      'assets/content.en-AAAAAAAA.js': 'e'.repeat(700),
      'assets/content.en.home-BBBBBBBB.js': 'h'.repeat(300),
    })
    const { totals } = measure(dist)
    expect(totals.js.raw).toBe(1500)
    expect(totals.css.raw).toBe(200)
    expect(totals.content.raw).toBe(1000)
    expect(totals.js.gzip).toBeGreaterThan(0)
    expect(totals.js.gzip).toBeLessThan(totals.js.raw)
  })

  it('counts a stylesheet the head carries as CSS, and a style inside the page not at all', () => {
    const css = 'c'.repeat(300)
    const html = INDEX.replace('<link rel="stylesheet" crossorigin href="/assets/index-c.css">', `<style>${css}</style>\n  <link rel="stylesheet" crossorigin href="/assets/index-c.css" disabled>`).replace(
      '</head></html>',
      '</head><body><svg><style>.x{fill:red}</style></svg></body></html>',
    )
    const dist = distWith(html, {
      'assets/index-a.js': 'a'.repeat(1000),
      'assets/motion-b.js': 'b'.repeat(500),
      'assets/index-c.css': 'c'.repeat(300),
      'assets/content.en-AAAAAAAA.js': 'e'.repeat(700),
      'assets/content.en.home-BBBBBBBB.js': 'h'.repeat(300),
    })
    const { files, totals } = measure(dist)
    expect(files.css.map((file) => file.path)).toEqual(['<style> in the head'])
    expect(totals.css.raw).toBe(300)
    expect(totals.css.gzip).toBeGreaterThan(0)
  })

  it('refuses an index.html with nothing to measure, rather than passing it as small', () => {
    expect(() => measure(distWith('<!doctype html>', {}))).toThrow(/no entry script/)
  })

  it("refuses an index.html that doesn't preload its language's shell of the copy", () => {
    const html = INDEX.replace(/\s*<link rel="modulepreload" crossorigin href="\/assets\/content\.en-[^>]*>/, '')
    const dist = distWith(html, { 'assets/index-a.js': 'a', 'assets/motion-b.js': 'b', 'assets/index-c.css': 'c' })
    expect(() => measure(dist)).toThrow(/preloads no shell/)
  })

  it("refuses an index.html that doesn't preload its own page of the copy", () => {
    const html = INDEX.replace(/\s*<link rel="modulepreload" crossorigin href="\/assets\/content\.en\.home[^>]*>/, '')
    const dist = distWith(html, { 'assets/index-a.js': 'a', 'assets/motion-b.js': 'b', 'assets/index-c.css': 'c' })
    expect(() => measure(dist)).toThrow(/preloads no page/)
  })
})

describe('contentChunk', () => {
  it("tells a language's shell from a page, and gives the page's slug back", () => {
    expect(contentChunk('/assets/content.ru-AAAAAAAA.js')).toEqual({ kind: 'shell', locale: 'ru' })
    expect(contentChunk('/assets/content.ru.work.yerkir-B_c-DDDD.js')).toEqual({ kind: 'page', locale: 'ru', page: 'work/yerkir' })
    expect(contentChunk('/assets/content.en.home-BBBBBBBB.js')).toEqual({ kind: 'page', locale: 'en', page: 'home' })
  })

  it('names no other file', () => {
    expect(contentChunk('/assets/content-f.js')).toBeUndefined()
    expect(contentChunk('/assets/index-a.js')).toBeUndefined()
    expect(contentChunk('/assets/content.en-AAAAAAAA.css')).toBeUndefined()
  })
})

describe('measureContent', () => {
  it('measures every chunk of the copy in dist/assets, and nothing else', () => {
    const dist = distWith(INDEX, {
      'assets/index-a.js': 'a'.repeat(1000),
      'assets/content.en-AAAAAAAA.js': 'e'.repeat(700),
      'assets/content.ru.work.yerkir-CCCCCCCC.js': 'y'.repeat(400),
    })
    const chunks = measureContent(dist).sort((a, b) => a.path.localeCompare(b.path))
    expect(chunks.map(({ kind, locale, raw }) => ({ kind, locale, raw }))).toEqual([
      { kind: 'shell', locale: 'en', raw: 700 },
      { kind: 'page', locale: 'ru', raw: 400 },
    ])
    expect(chunks[1]).toMatchObject({ page: 'work/yerkir', path: '/assets/content.ru.work.yerkir-CCCCCCCC.js' })
  })
})

describe('contentOverBudget', () => {
  const limits = {
    js: { raw: 100, gzip: 50 },
    css: { raw: 20, gzip: 10 },
    shell: { raw: 60, gzip: 30 },
    page: { raw: 40, gzip: 20 },
  }

  it('holds a shell to the shell limit and a page to the page limit, allowing exactly the limit', () => {
    const chunks = [
      { kind: 'shell' as const, path: '/assets/content.en-AAAAAAAA.js', raw: 60, gzip: 30 },
      { kind: 'page' as const, path: '/assets/content.en.home-BBBBBBBB.js', raw: 40, gzip: 20 },
    ]
    expect(contentOverBudget(chunks, limits)).toEqual([])
  })

  it('names each chunk past its limit', () => {
    const chunks = [
      { kind: 'shell' as const, path: '/assets/content.ru-AAAAAAAA.js', raw: 50, gzip: 31 },
      { kind: 'page' as const, path: '/assets/content.ru.work.yerkir-CCCCCCCC.js', raw: 50, gzip: 20 },
    ]
    expect(contentOverBudget(chunks, limits)).toEqual([
      { kind: 'shell', measure: 'gzip', size: 31, limit: 30, path: '/assets/content.ru-AAAAAAAA.js' },
      { kind: 'page', measure: 'raw', size: 50, limit: 40, path: '/assets/content.ru.work.yerkir-CCCCCCCC.js' },
    ])
  })
})

describe('codeWithSnapshot', () => {
  it('names the code chunk that carries the snapshot, and only that one', () => {
    const dist = distWith(INDEX, {
      'assets/index-a.js': 'const s={checksum:"abc123",pages:[]}',
      'assets/motion-b.js': 'export const m=1',
    })
    const files = [
      { path: '/assets/index-a.js', raw: 0, gzip: 0 },
      { path: '/assets/motion-b.js', raw: 0, gzip: 0 },
    ]
    expect(codeWithSnapshot(dist, files, 'abc123')).toEqual(['/assets/index-a.js'])
  })
})

describe('overBudget', () => {
  const limits = {
    js: { raw: 100, gzip: 50 },
    css: { raw: 20, gzip: 10 },
    shell: { raw: 60, gzip: 30 },
    page: { raw: 40, gzip: 20 },
  }

  it('allows exactly the limit', () => {
    expect(overBudget({ js: limits.js, css: limits.css }, limits)).toEqual([])
  })

  it('names each limit that was passed, and leaves the copy to its own budget', () => {
    const totals = { js: { raw: 101, gzip: 50 }, css: { raw: 20, gzip: 11 }, content: { raw: 900, gzip: 300 } }
    expect(overBudget(totals, limits)).toEqual([
      { kind: 'js', measure: 'raw', size: 101, limit: 100 },
      { kind: 'css', measure: 'gzip', size: 11, limit: 10 },
    ])
  })
})

describe('refreshesFromCms', () => {
  const files = [
    { path: '/assets/index-a.js', raw: 0, gzip: 0 },
    { path: '/assets/motion-b.js', raw: 0, gzip: 0 },
  ]

  it('finds the check for a newer publish in the code the first page loads', () => {
    const dist = distWith(INDEX, {
      'assets/index-a.js': 'fetch(`${o}/api/public/manifest`)',
      'assets/motion-b.js': 'export const m=1',
    })
    expect(refreshesFromCms(dist, files)).toBe(true)
  })

  it('tells a build without the CMS address, which drops that check, from the one Vercel ships', () => {
    const dist = distWith(INDEX, { 'assets/index-a.js': 'const a=1', 'assets/motion-b.js': 'export const m=1' })
    expect(refreshesFromCms(dist, files)).toBe(false)
  })
})

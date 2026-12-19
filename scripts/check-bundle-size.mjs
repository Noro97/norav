#!/usr/bin/env node
// =============================================================================
// Fails when the code, the stylesheets or the baked content a page loads first
// grows past its limit.
//
// Reads dist/index.html, so it counts what the browser is told to fetch before
// anything else: the entry script, the chunks preloaded with it, and the
// stylesheets, linked or carried in the head (scripts/inline-stylesheet.mjs).
// Lazy chunks don't count. The baked copy is preloaded too, a language's shell
// and the page's own chunk (vite-content-plugin.ts), and each content chunk of
// the build counts against a budget of its own, so that content and code can't
// eat into each other's.
//
// Runs in CI, not in `npm run build`. The Vercel build bakes whatever is published,
// and publishing content must never be able to fail a deploy. CI builds the
// committed snapshot, so a rebake that adds content can need a higher content
// limit: raise it in that PR, and say why.
// =============================================================================
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { CONTENT_BUDGET } from '../packages/content-schema/src/content-budget.ts'
import { isDisabled } from './inline-stylesheet.mjs'

/**
 * Bytes, on CI's Node 26. Gzip output differs slightly between Node versions, so a
 * local run on another Node can read a little differently from CI.
 *
 * JS is the code alone. Until 2026-11-28 the snapshot sat inside the entry chunk,
 * and every publish that added copy pushed this limit up, to 363 KB raw and 119 KB
 * gzip with version 32. The snapshot is its own chunk now (src/content/baked.ts),
 * measured on its own as `content`, and this limit came down to the code's own size.
 *
 * Raised to 323 KB raw and 106 KB gzip on 2026-11-28 (S12): Russian adds the language
 * switch, loading a language's snapshot and strings before hydration, and hreflang
 * kept current, 1.5 KB raw (320.5 to 322.0). The Russian strings themselves load only
 * on Russian pages.
 *
 * Lowered to 322.5 KB raw and 104.6 KB gzip on 2026-12-05 (S13): the measure plus 1.5 KB
 * gzip, and its raw equivalent, rounded up to 100 bytes. Until then CI measured a build
 * without VITE_CMS_URL, which drops the check for a newer publish, and production's entry
 * was 324.4 KB raw, past the limit unseen. CI now builds as Vercel does, and the entry
 * left behind the projects and terminal strings (src/i18n/lazy-namespaces.ts): 317.8 KB
 * raw and 103.0 KB gzip.
 *
 * `shell` is a language's shell of the copy, which every page loads, and `page` is each
 * page's own chunk, which only that page loads; every one in dist/assets is checked. Their
 * limits live in packages/content-schema/src/content-budget.ts, with their history, because
 * the CMS's publish dialog measures the next publication against the same numbers. Raise
 * them there.
 *
 * On 2026-12-16 loading each page's copy on its own added 0.7 KB raw to the entry, and
 * leaving out the modulepreload polyfill (vite.config.ts) and the share crop, which only
 * the build reads (src/entry-server.tsx), took 1.0 KB off: the loader paid for itself,
 * and left about 100 bytes of gzip more than before.
 *
 * Raised to 104.7 KB gzip on 2026-12-17: main had 45 bytes of gzip left on CI, and the
 * owner's footer and menu changes (the EN/RU switch, the terminal's button in the footer,
 * the work cards' picture side) took 86 more. The terminal's window, its styles and its
 * focus handling went to its lazy chunk; what's left draws on every page's first paint.
 *
 * Raised to 104.8 KB gzip the same day: the section skeleton that replaced the spinners
 * (owner) and the menu lighting the Lab, whose item is a plain link, took most of the 100
 * bytes back. Both draw on the first paint of every page, so neither can be lazy.
 *
 * Raised to 104.9 KB gzip on 2026-12-19: main had about 20 bytes of gzip left on CI, whose
 * gzip counts some 135 bytes more than the Mac's, and the reload that saves a tab older than
 * the deploy (src/content/redraw.ts) took about 80. It runs when a file can't be fetched, so
 * it can't be a file of its own.
 *
 * Raised to 105.1 KB gzip the same day: the boundary that keeps a section that throws from
 * taking the whole site down (src/components/OrNothing.tsx, owner) took about 150. It stands
 * round every section from the first render, so it can't be lazy.
 *
 * One stylesheet holds every class in `src`, lazy or not, so a lazy section still
 * counts here. Since 2026-12-08 (S15) `/` carries it in its head rather than linking
 * it, and the same bytes are measured from the `<style>`.
 *
 * Raised to 17.5 KB gzip on 2026-12-14 (S33): the ten sections the CMS got back bring
 * their own rules (the ribbon's loop, the release track, the tilted picture), which took
 * the sheet to 17.08 KB. The owner asked for richer pages, and the web rules allow 30 KB.
 */
export const LIMITS = {
  js: { raw: 322_500, gzip: 105_100 },
  css: { raw: 127_000, gzip: 17_500 },
  shell: CONTENT_BUDGET.shell,
  page: CONTENT_BUDGET.page,
}

/** What index.html loads up front, added up and held to one limit each. */
const KINDS = ['js', 'css']

const ASSET = /^\/assets\//
/**
 * A chunk of the baked copy, as vite-content-plugin.ts names it: `content.ru-<hash>.js` is
 * the Russian shell, `content.ru.work.yerkir-<hash>.js` the page /ru/work/yerkir. Rollup's
 * hashes are eight characters.
 */
const CONTENT = /^content\.([a-z]{2})(?:\.([a-z0-9.-]+))?-[\w-]{8}\.js$/
const isContent = (path) => path.startsWith('/assets/') && CONTENT.test(path.slice('/assets/'.length))

/** The same-origin files index.html loads up front. External URLs aren't ours to budget. */
export function entryAssets(html) {
  const tags = html.match(/<(?:script|link)\b[^>]*>/g) ?? []
  const attribute = (tag, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1]
  const js = []
  const css = []
  const content = []

  for (const tag of tags) {
    const src = attribute(tag, 'src')
    const href = attribute(tag, 'href')
    const rel = attribute(tag, 'rel')
    const script =
      tag.startsWith('<script') && attribute(tag, 'type') === 'module' && src && ASSET.test(src) ? src : undefined
    const preload = rel === 'modulepreload' && href && ASSET.test(href) ? href : undefined
    for (const path of [script, preload]) {
      if (path) (isContent(path) ? content : js).push(path)
    }
    if (rel === 'stylesheet' && href && ASSET.test(href) && !isDisabled(tag)) css.push(href)
  }

  return { js, css, content }
}

/**
 * The stylesheets the head carries as text: the site's own, on a page whose first
 * screen is text (scripts/inline-stylesheet.mjs). A style inside the page, such as
 * one in an SVG, isn't a stylesheet the first paint loads, and doesn't count.
 */
export function headStyles(html) {
  const head = html.slice(0, Math.max(html.indexOf('</head>'), 0))
  return [...head.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((match) => match[1])
}

function measureBytes(path, bytes) {
  return { path, raw: bytes.length, gzip: gzipSync(bytes, { level: 9 }).length }
}

function measureFile(dist, path) {
  return measureBytes(path, readFileSync(join(dist, path)))
}

function total(files) {
  return files.reduce((sum, file) => ({ raw: sum.raw + file.raw, gzip: sum.gzip + file.gzip }), { raw: 0, gzip: 0 })
}

/**
 * What a content chunk is: a language's shell, or the page it holds, named by its slug.
 * Undefined for any other file.
 */
export function contentChunk(path) {
  const match = CONTENT.exec(path.replace(/^\/assets\//, ''))
  if (!match) return undefined
  const [, locale, page] = match
  return page ? { kind: 'page', locale, page: page.replaceAll('.', '/') } : { kind: 'shell', locale }
}

/**
 * Throws when index.html lists no script or stylesheet, so a broken build can't pass
 * as a small one, and when it doesn't preload the home page's copy, its language's
 * shell and its own page, because hydration would then wait a round trip for them.
 */
export function measure(dist) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8')
  const assets = entryAssets(html)
  const inline = headStyles(html).map((css) => measureBytes('<style> in the head', Buffer.from(css)))
  if (assets.js.length === 0 || assets.css.length + inline.length === 0) {
    throw new Error(`${join(dist, 'index.html')} lists no entry script or stylesheet. Run the build first.`)
  }
  for (const kind of ['shell', 'page']) {
    if (!assets.content.some((path) => contentChunk(path).kind === kind)) {
      throw new Error(`${join(dist, 'index.html')} preloads no ${kind} of the baked copy. See vite-content-plugin.ts and scripts/prerender.mjs.`)
    }
  }
  const linked = Object.fromEntries(['js', 'css', 'content'].map((kind) => [kind, assets[kind].map((path) => measureFile(dist, path))]))
  const files = { ...linked, css: [...linked.css, ...inline] }
  return { files, totals: Object.fromEntries(['js', 'css', 'content'].map((kind) => [kind, total(files[kind])])) }
}

/** Every chunk of the baked copy in dist/assets, measured, with what it is. */
export function measureContent(dist) {
  const assets = join(dist, 'assets')
  return readdirSync(assets)
    .map((file) => `/assets/${file}`)
    .filter(isContent)
    .map((path) => ({ ...contentChunk(path), ...measureFile(dist, path) }))
}

/** Every content chunk past its limit, as `{ kind, measure, size, limit, path }`. */
export function contentOverBudget(chunks, limits = LIMITS) {
  return chunks.flatMap((chunk) =>
    ['raw', 'gzip']
      .filter((measure) => chunk[measure] > limits[chunk.kind][measure])
      .map((measure) => ({ kind: chunk.kind, measure, size: chunk[measure], limit: limits[chunk.kind][measure], path: chunk.path })),
  )
}

/** The code files that carry the snapshot's checksum: the copy is back inside the code. */
export function codeWithSnapshot(dist, files, checksum) {
  return files.filter((file) => readFileSync(join(dist, file.path), 'utf8').includes(checksum)).map((file) => file.path)
}

/**
 * Whether the first page's code checks the CMS for a newer publish. Only a build with
 * VITE_CMS_URL, as Vercel's is, keeps that code; without it the minifier drops it, about
 * 2 KB raw, and the sizes here would describe an entry that never ships.
 */
export function refreshesFromCms(dist, files) {
  return files.some((file) => readFileSync(join(dist, file.path), 'utf8').includes('/api/public/manifest'))
}

/** Every limit the code and styles are past, as `{ kind, measure, size, limit }`. */
export function overBudget(totals, limits = LIMITS) {
  return KINDS.flatMap((kind) =>
    ['raw', 'gzip']
      .filter((measure) => totals[kind][measure] > limits[kind][measure])
      .map((measure) => ({ kind, measure, size: totals[kind][measure], limit: limits[kind][measure] })),
  )
}

const kb = (bytes) => `${(bytes / 1000).toFixed(1)} KB`

function main() {
  const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
  let sizes
  try {
    sizes = measure(dist)
  } catch (error) {
    console.error(`[size] ${error.message}`)
    process.exit(1)
  }

  if (!refreshesFromCms(dist, sizes.files.js)) {
    console.error('[size] The entry has no check for a newer publish, so it was built without VITE_CMS_URL.')
    console.error('[size] Build as Vercel does: VITE_CMS_URL=https://cms.norav.dev npm run build')
    process.exit(1)
  }

  const { checksum } = JSON.parse(readFileSync(join(dist, '..', 'src', 'content', 'snapshot.en.json'), 'utf8'))
  const inlined = codeWithSnapshot(dist, sizes.files.js, checksum)
  if (inlined.length > 0) {
    console.error(`[size] ${inlined.join(', ')} carries the baked snapshot. Import it only from src/content/baked.ts.`)
    process.exit(1)
  }

  for (const kind of KINDS) {
    for (const file of sizes.files[kind]) {
      console.log(`[size]   ${file.path}  ${kb(file.raw)}, ${kb(file.gzip)} gzip`)
    }
    const { raw, gzip } = sizes.totals[kind]
    // In bytes too: CI's gzip reads differently from a Mac's, so tenths of a KB hide a small margin.
    console.log(
      `[size] ${kind}: ${kb(raw)} of ${kb(LIMITS[kind].raw)}, ${kb(gzip)} of ${kb(LIMITS[kind].gzip)} gzip, ${LIMITS[kind].gzip - gzip} bytes of gzip left`,
    )
  }

  // What the first page loads of the copy, and every chunk of it against its limit.
  for (const locale of ['', 'ru']) {
    const page = join(dist, locale, 'index.html')
    if (!existsSync(page)) continue
    const preloaded = total(entryAssets(readFileSync(page, 'utf8')).content.map((path) => measureFile(dist, path)))
    console.log(`[size] /${locale} preloads ${kb(preloaded.raw)} of copy, ${kb(preloaded.gzip)} gzip: its shell and its own page`)
  }
  const chunks = measureContent(dist)
  for (const locale of [...new Set(chunks.map((chunk) => chunk.locale))]) {
    const own = chunks.filter((chunk) => chunk.locale === locale)
    const shell = own.find((chunk) => chunk.kind === 'shell')
    const largest = own.filter((chunk) => chunk.kind === 'page').sort((a, b) => b.gzip - a.gzip)[0]
    for (const [label, chunk, limit] of [
      ['shell', shell, LIMITS.shell],
      [`largest page, ${largest?.page}`, largest, LIMITS.page],
    ]) {
      if (!chunk) continue
      console.log(
        `[size] content (${locale}) ${label}: ${kb(chunk.raw)} of ${kb(limit.raw)}, ${kb(chunk.gzip)} of ${kb(limit.gzip)} gzip, ${limit.gzip - chunk.gzip} bytes of gzip left`,
      )
    }
  }
  if (!chunks.some((chunk) => chunk.kind === 'shell')) {
    console.error('[size] dist/assets has no shell of the baked copy. See vite-content-plugin.ts.')
    process.exit(1)
  }
  // A chunk of the copy named some other way would go unmeasured.
  const unread = readdirSync(join(dist, 'assets')).filter((file) => file.startsWith('content.') && !isContent(`/assets/${file}`))
  if (unread.length > 0) {
    console.error(`[size] ${unread.join(', ')} look like the baked copy, but the size check can't read their names. See CONTENT here.`)
    process.exit(1)
  }
  const over = [
    ...overBudget(sizes.totals),
    ...contentOverBudget(chunks).map((item) => ({ ...item, kind: `content ${item.kind} ${item.path}` })),
  ]
  if (over.length > 0) {
    for (const { kind, measure, size, limit } of over) {
      console.error(`[size] ${kind} ${measure} is ${size} bytes, past its limit of ${limit}.`)
    }
    console.error('[size] Load it later, or raise the limit and say why in the PR: scripts/check-bundle-size.mjs for code and styles, packages/content-schema/src/content-budget.ts for content.')
    process.exit(1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()

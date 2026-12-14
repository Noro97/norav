#!/usr/bin/env node
// =============================================================================
// Fails when the code, the stylesheets or the baked content every page loads
// first grows past its limit.
//
// Reads dist/index.html, so it counts what the browser is told to fetch before
// anything else: the entry script, the chunks preloaded with it, and the
// stylesheets, linked or carried in the head (scripts/inline-stylesheet.mjs).
// Lazy chunks don't count. The baked snapshot is preloaded too, and
// counts against a budget of its own, so that content and code can't eat into
// each other's.
//
// Runs in CI, not in `npm run build`. The Vercel build bakes whatever is published,
// and publishing content must never be able to fail a deploy. CI builds the
// committed snapshot, so a rebake that adds content can need a higher content
// limit: raise it in that PR, and say why.
// =============================================================================
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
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
 * `content` is one locale's snapshot, which is all a page loads, checked for English on
 * `/` and for Russian on `/ru`. Version 32 was 43.0 KB raw and 14.1 KB gzip, under a
 * limit of 64 and 20. Russian (S12) is the larger: Cyrillic takes two bytes a letter in
 * UTF-8, and version 34 is 70.2 KB raw and 22.7 KB gzip in Russian, 54.8 and 18.7 in
 * English. The limit rose to 76 and 25, the same headroom as before. Past it, a post's
 * body should load with its page rather than with every page.
 *
 * Raised to 92 KB raw and 28.5 KB gzip on 2026-12-14 (S33): the owner asked for fuller
 * pages, and version 47 adds 17 sections in both languages. Russian is 86.1 KB raw and
 * 26.0 KB gzip, English 67.0 and 21.5; the limit keeps about the same headroom again.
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
  js: { raw: 322_500, gzip: 104_600 },
  css: { raw: 127_000, gzip: 17_500 },
  content: { raw: 92_000, gzip: 28_500 },
}

const KINDS = ['js', 'css', 'content']

const ASSET = /^\/assets\//
/** The chunk Vite makes of src/content/snapshot.<locale>.json. */
const SNAPSHOT = /^\/assets\/snapshot\.[a-z]{2}-[\w-]+\.js$/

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
      if (path) (SNAPSHOT.test(path) ? content : js).push(path)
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
 * Throws when index.html lists no script or stylesheet, so a broken build can't pass
 * as a small one, and when it preloads no snapshot, because hydration would then
 * wait a round trip for it.
 */
export function measure(dist) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8')
  const assets = entryAssets(html)
  const inline = headStyles(html).map((css) => measureBytes('<style> in the head', Buffer.from(css)))
  if (assets.js.length === 0 || assets.css.length + inline.length === 0) {
    throw new Error(`${join(dist, 'index.html')} lists no entry script or stylesheet. Run the build first.`)
  }
  if (assets.content.length === 0) {
    throw new Error(`${join(dist, 'index.html')} preloads no baked snapshot. See preloadSnapshotPlugin in vite.config.ts.`)
  }
  const linked = Object.fromEntries(KINDS.map((kind) => [kind, assets[kind].map((path) => measureFile(dist, path))]))
  const files = { ...linked, css: [...linked.css, ...inline] }
  return { files, totals: Object.fromEntries(KINDS.map((kind) => [kind, total(files[kind])])) }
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

/** Every limit the totals are past, as `{ kind, measure, size, limit }`. */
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

  // A page in another language loads that language's snapshot instead, under the same budget.
  const over = overBudget(sizes.totals)
  for (const locale of ['ru']) {
    const page = join(dist, locale, 'index.html')
    if (!existsSync(page)) continue
    const files = entryAssets(readFileSync(page, 'utf8')).content.map((path) => measureFile(dist, path))
    const content = total(files)
    for (const file of files) console.log(`[size]   ${file.path}  ${kb(file.raw)}, ${kb(file.gzip)} gzip`)
    console.log(`[size] content (${locale}): ${kb(content.raw)} of ${kb(LIMITS.content.raw)}, ${kb(content.gzip)} of ${kb(LIMITS.content.gzip)} gzip`)
    if (files.length === 0) {
      console.error(`[size] ${page} preloads no snapshot.`)
      process.exit(1)
    }
    over.push(
      ...overBudget({ js: { raw: 0, gzip: 0 }, css: { raw: 0, gzip: 0 }, content }).map((item) => ({ ...item, kind: `content (${locale})` })),
    )
  }
  if (over.length > 0) {
    for (const { kind, measure, size, limit } of over) {
      console.error(`[size] ${kind} ${measure} is ${size} bytes, past its limit of ${limit}.`)
    }
    console.error('[size] Load it later, or raise the limit in scripts/check-bundle-size.mjs and say why in the PR.')
    process.exit(1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()

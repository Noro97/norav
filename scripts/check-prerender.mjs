#!/usr/bin/env node
// =============================================================================
// Fails when a published route isn't real HTML with a head of its own. Runs in CI
// on the committed snapshot. prerender.mjs itself never fails a deploy.
// =============================================================================
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { suitsFirstPaint } from './inline-stylesheet.mjs'
import { contentAssets, fileFor, readContentChunks } from './prerender.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const { routes } = await import(pathToFileURL(join(root, 'node_modules/.cache/prerender/entry-server.js')).href)
const SITE = 'https://norav.dev'
const chunks = readContentChunks(root)

/** A PNG's width×height, from its header, or undefined when there's no PNG there. */
function pngSize(file) {
  if (!existsSync(file)) return undefined
  const bytes = readFileSync(file)
  if (bytes.toString('ascii', 1, 4) !== 'PNG') return undefined
  return `${bytes.readUInt32BE(16)}×${bytes.readUInt32BE(20)}`
}

/** What each page ends with: the script that keeps the reader's place in the other language and fetches that page ahead (src/lib/keep-place.ts). */
const carriesSwitchScript = (html) => /<script>[^<]*norav:place/.test(html)

/**
 * A text page's head carries the rules its markup uses: 49 to 61% of the stylesheet on
 * 2026-12-21. Past this share the trimming in scripts/inline-stylesheet.mjs has stopped
 * working, and every page would carry the whole file again with nothing else failing.
 */
const MOST_OF_THE_SHEET = 0.75
const sheetSizes = new Map()
function shareOfSheet(html) {
  const head = html.slice(0, html.indexOf('</head>'))
  const style = /<style>([\s\S]*?)<\/style>/.exec(head)?.[1]
  const href = /<link rel="stylesheet" crossorigin href="(\/assets\/index-[\w-]+\.css)" disabled>/.exec(head)?.[1]
  if (!style || !href) return 0
  if (!sheetSizes.has(href)) sheetSizes.set(href, readFileSync(join(dist, href)).length)
  return style.length / sheetSizes.get(href)
}

const problems = []
const titles = new Map()
for (const route of routes()) {
  const file = fileFor(dist, route.path)
  if (!existsSync(file)) {
    problems.push(`${route.path}: no file`)
    continue
  }
  const html = readFileSync(file, 'utf8')
  const title = /<title[^>]*>([^<]*)<\/title>/.exec(html)?.[1] ?? ''
  if (!title) problems.push(`${route.path}: no title`)
  // An untranslated post under /ru repeats its English title on purpose, and its canonical says so.
  if (route.canonical === `${SITE}${route.path}`) {
    if (titles.has(title)) problems.push(`${route.path}: same title as ${titles.get(title)}`)
    titles.set(title, route.path)
  }
  if (!html.includes(`<html lang="${route.locale}"`)) problems.push(`${route.path}: not marked as ${route.locale}`)
  for (const { hreflang, href } of route.alternates) {
    if (!html.includes(`<link rel="alternate" hreflang="${hreflang}" href="${href}" />`)) {
      problems.push(`${route.path}: no ${hreflang} alternate`)
    }
  }
  // Hydration waits for the copy it was rendered from: its language's shell, and a page's own chunk.
  const content = contentAssets(chunks, route)
  const copy = [content?.shell ?? `a ${route.locale} shell`, ...(route.page ? [content?.page ?? `a chunk of ${route.page}`] : [])]
  for (const chunk of copy) {
    if (!html.includes(`<link rel="modulepreload" crossorigin href="${chunk}">`)) problems.push(`${route.path}: doesn't preload ${chunk}`)
  }
  if (!html.includes(`<link rel="canonical" href="${route.canonical}"`)) problems.push(`${route.path}: no canonical`)
  if (!html.includes(`<meta property="og:url" content="${route.canonical}"`)) problems.push(`${route.path}: no og:url`)
  if (!carriesSwitchScript(html)) problems.push(`${route.path}: the language switch's script isn't at its end`)
  if (!/<main\b/.test(html)) problems.push(`${route.path}: no content`)
  if (!suitsFirstPaint(html)) {
    problems.push(`${route.path}: its stylesheet should be in its head, or linked if its first screen is a picture (scripts/inline-stylesheet.mjs)`)
  }
  const share = shareOfSheet(html)
  if (share > MOST_OF_THE_SHEET) {
    problems.push(`${route.path}: its head carries ${Math.round(share * 100)}% of the stylesheet, rules its markup doesn't use included`)
  }
  if (route.card) {
    // The committed snapshot's pages all draw: a missing card here is a renderer that broke.
    const image = /<meta property="og:image" content="([^"]*)"/.exec(html)?.[1]
    if (image !== `${SITE}${route.card}`) problems.push(`${route.path}: og:image is ${image}, not its card`)
    const size = pngSize(join(dist, ...route.card.split('/').filter(Boolean)))
    if (size !== '1200×630') problems.push(`${route.path}: share card is ${size ?? 'missing'}`)
  }
  // A drawn cover the page asks for and the build didn't write would leave an empty box until hydration hides it.
  for (const [, src] of html.matchAll(/<img[^>]*src="(\/covers\/[^"]+)"/g)) {
    if (!existsSync(join(dist, ...src.split('/').filter(Boolean)))) problems.push(`${route.path}: no cover at ${src}`)
  }
  // A section React held back to swap in by script isn't in the first paint.
  if (html.includes('<!--$?-->') || html.includes('$RC')) problems.push(`${route.path}: a section arrives by script`)
}

const notFound = existsSync(join(dist, '404.html')) ? readFileSync(join(dist, '404.html'), 'utf8') : ''
if (!notFound.includes('name="robots" content="noindex"')) problems.push('404.html: missing, or not the not-found page')
if (!/<link rel="stylesheet" crossorigin href="\/assets\/NotFound-[\w-]+\.css">/.test(notFound)) {
  problems.push("404.html: the map's stylesheet isn't in its head")
}

for (const problem of problems) console.error(`[prerender] ${problem}`)
console.log(`[prerender] ${routes().length} routes checked, ${problems.length} problems`)
if (problems.length > 0) process.exit(1)

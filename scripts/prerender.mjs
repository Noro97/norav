// =============================================================================
// Writes one HTML file per published route into dist, from the server build of
// src/entry-server.tsx: real content, its own title, description, canonical and
// Open Graph tags. Real files win on Vercel, so these serve directly.
//
// dist/404.html answers everything else. It's the shell with the not-found page
// in it, and the browser renders the address itself, so a page published since
// this build still shows up for a reader until the rebuild finishes.
//
// A route that fails to render keeps the empty shell and reports it, the same
// bargain as fetch-content.mjs: content must never cost a deploy. CI builds the
// committed snapshot and runs check-prerender.mjs, which fails on that shell.
// =============================================================================
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CONTENT_CHUNKS } from './chunk-graph.mjs'
import { carriesStylesheet, leadsWithPicture, linkStylesheet, trimStylesheet } from './inline-stylesheet.mjs'

const escapeAttribute = (value) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const metaPattern = (tag) => new RegExp(`(<meta\\s+${tag}\\s+content=")([^"]*)("\\s*/?>)`)

/** A tag's value for this page, keeping the shell's in `data-shell` when they differ. */
function setContent(html, tag, value) {
  if (!value) return html
  return html.replace(metaPattern(tag), (whole, open, shell, close) => {
    const next = escapeAttribute(value)
    return next === shell ? whole : `${open}${next}" data-shell="${shell}${close}`
  })
}

function contentOf(html, tag) {
  return metaPattern(tag).exec(html)?.[2]
}

function removeTag(html, tag) {
  return html.replace(new RegExp(`[ \\t]*<meta\\s+${tag}\\s+content="[^"]*"\\s*/?>\\n?`), '')
}

/** The shell with a route's head and content written in. */
export function fillShell(
  shell,
  {
    path,
    title,
    description,
    image,
    imageAlt,
    card,
    canonical,
    body,
    theme = {},
    noindex = false,
    styles = [],
    locale = 'en',
    alternates = [],
    language,
    content,
  },
) {
  let html = shell
  if (locale !== 'en') {
    html = html.replace(/<html lang="en"/, `<html lang="${escapeAttribute(locale)}"`)
    html = setContent(html, 'property="og:locale"', OG_LOCALES[locale] ?? locale)
  }
  // A page preloads its language's shell of the copy where the shell has English's, and its
  // own chunk right after it: both arrive with the entry, and hydration waits for neither.
  if (content) {
    html = html.replace(
      /(<link rel="modulepreload" crossorigin href=")\/assets\/content\.en-[\w-]+\.js(">)/,
      (_, open, close) =>
        `${open}${escapeAttribute(content.shell)}${close}` +
        (content.page ? `\n${open}${escapeAttribute(content.page)}${close}` : ''),
    )
  }
  const style = Object.entries(theme)
    .map(([name, value]) => `${name}:${value}`)
    .join(';')
  if (style) html = html.replace(/<html\b([^>]*)>/, (_, attributes) => `<html${attributes} style="${escapeAttribute(style)}">`)
  if (theme['--color-background']) {
    html = setContent(html, 'name="theme-color"', theme['--color-background']).replace(/ data-shell="[^"]*"(\s*\/?>)/, '$1')
  }

  if (title) {
    html = html.replace(/<title>([^<]*)<\/title>/, (whole, shellTitle) => {
      const next = escapeAttribute(title)
      return next === shellTitle ? whole : `<title data-shell="${shellTitle}">${next}</title>`
    })
    html = setContent(html, 'property="og:title"', title)
    html = setContent(html, 'name="twitter:title"', title)
  }
  html = setContent(html, 'name="description"', description)
  html = setContent(html, 'property="og:description"', description)
  html = setContent(html, 'name="twitter:description"', description)
  if (image && image !== contentOf(html, 'property="og:image"')) {
    html = setContent(html, 'property="og:image"', image)
    html = setContent(html, 'name="twitter:image"', image)
    // The shell's alt and size describe the shell's card. A page's own image gets
    // its own alt, and no size, so an unfurler reads the file's rather than a wrong one.
    // A drawn card is the shell card's size, so that stays.
    const alt = imageAlt || title
    for (const tag of ['property="og:image:alt"', 'name="twitter:image:alt"']) {
      html = alt ? setContent(html, tag, alt) : removeTag(html, tag)
    }
    if (!card) {
      html = removeTag(html, 'property="og:image:width"')
      html = removeTag(html, 'property="og:image:height"')
    }
  }

  const head = []
  if (canonical) {
    head.push(`<link rel="canonical" href="${escapeAttribute(canonical)}" />`)
    head.push(`<meta property="og:url" content="${escapeAttribute(canonical)}" />`)
  }
  for (const { hreflang, href } of alternates) {
    head.push(`<link rel="alternate" hreflang="${escapeAttribute(hreflang)}" href="${escapeAttribute(href)}" />`)
  }
  if (language) head.push(`<link rel="modulepreload" crossorigin href="${escapeAttribute(language.strings)}">`)
  if (noindex) head.push('<meta name="robots" content="noindex" />')
  for (const href of styles) head.push(`<link rel="stylesheet" crossorigin href="${escapeAttribute(href)}">`)
  // Functions, not strings: in a replacement string `$&` and `$'` in the copy would paste in the shell.
  html = html.replace('</head>', () => `${head.map((tag) => `  ${tag}`).join('\n')}\n  </head>`)

  const page = html.replace(
    '<div id="root"></div>',
    () => `<div id="root" data-prerendered="${escapeAttribute(path)}">${body}</div>`,
  )
  // A page whose first screen is a picture links the stylesheet, so its head stays small, and
  // another carries only the rules it uses (scripts/inline-stylesheet.mjs).
  if (leadsWithPicture(body)) return linkStylesheet(page)
  return carriesStylesheet(page) ? trimStylesheet(page) : page
}

/**
 * Draws each page's share card into dist, for pages with no image of their own.
 * A card that can't be drawn, or a renderer that won't load, leaves its page on
 * the shell's card: a share image must never cost a deploy.
 */
export async function drawCards(dist, routes, { name, tokens }) {
  let cards
  try {
    cards = await import('./share-cards.mjs')
  } catch (error) {
    console.error(`[prerender] no share cards, every page keeps the shell's: ${error.message}`)
    return routes.map(withoutCard)
  }
  const palette = cards.paletteOf(tokens)
  const drawn = []
  for (const route of routes) {
    if (!route.card) {
      drawn.push(route)
      continue
    }
    try {
      const png = await cards.drawCard({
        title: route.cardTitle ?? route.title ?? name,
        description: route.description,
        name,
        palette,
        cover: route.cover?.svg,
      })
      const file = join(dist, ...route.card.split('/').filter(Boolean))
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, png)
      drawn.push(route)
    } catch (error) {
      console.error(`[prerender] ${route.path} keeps the shell's share card: ${error.message}`)
      drawn.push(withoutCard(route))
    }
  }
  return drawn
}

/** How long a page's own share image may take to arrive, and the most of it the build will hold. */
const IMAGE_WAIT_MS = 20_000
const IMAGE_MAX_BYTES = 25 * 1024 * 1024

async function fetchImage(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(IMAGE_WAIT_MS) })
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length > IMAGE_MAX_BYTES) throw new Error(`${url} is over ${IMAGE_MAX_BYTES / 1024 / 1024} MB`)
  return bytes
}

/** The first line of a failure, so each one is a single log line. */
const reason = (error) => String(error?.message ?? error).split('\n')[0]

/**
 * Cuts the share image of each page that has its own image and a focal point, to the card's
 * 1200×630 round that point, and points the page's og:image at the cut (src/content/share-crop.ts).
 * Any failure (the image can't be fetched or decoded, a type that isn't drawn, such as SVG) keeps
 * the page's own image as the CMS published it: a share image must never cost a deploy.
 */
export async function drawCrops(dist, routes, { fetchImage: load = fetchImage } = {}) {
  if (!routes.some((route) => route.crop)) return routes
  let cards
  try {
    cards = await import('./share-cards.mjs')
  } catch (error) {
    console.error(`[prerender] no share crops, every page keeps its own image: ${reason(error)}`)
    return routes.map(({ crop, ...route }) => route)
  }
  // One image can be on more than one page, in more than one language.
  const images = new Map()
  const drawn = []
  for (const { crop, ...route } of routes) {
    if (!crop) {
      drawn.push(route)
      continue
    }
    try {
      if (!images.has(crop.image)) images.set(crop.image, load(crop.image))
      const png = await cards.drawCrop({ image: await images.get(crop.image), focus: crop.focus })
      writeInside(dist, crop.path, png)
      // `card`, because the cut is the card's size: fillShell keeps the size tags for it.
      drawn.push({ ...route, image: crop.url, card: crop.path })
    } catch (error) {
      console.error(`[prerender] ${route.path} keeps its own share image: ${reason(error)}`)
      drawn.push(route)
    }
  }
  return drawn
}

/** Writes a file at a path of the build, never outside it, whatever the path holds. */
function writeInside(dist, src, data) {
  const file = resolve(dist, ...src.split('/').filter(Boolean))
  if (!file.startsWith(resolve(dist) + sep)) throw new Error(`${src} is outside the build`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, data)
}

/**
 * Writes the cover the build drew for each post with none uploaded, where the page
 * asks for it (src/content/post-view.ts). An English post under /ru shares the English
 * file. One that can't be written is left out, and the page hides the picture.
 */
export function writeCovers(dist, routes) {
  const written = new Set()
  for (const { path, cover } of routes) {
    if (!cover || written.has(cover.src)) continue
    try {
      // The path holds a post's slug, which the CMS keeps to [a-z0-9-]; this keeps the write in dist regardless.
      writeInside(dist, cover.src, cover.svg)
      written.add(cover.src)
    } catch (error) {
      console.error(`[prerender] ${path} has no cover: ${error.message}`)
    }
  }
}

const SITE = 'https://norav.dev'

/** Where a redirect may lead: a path on this site, or an https address. Never `//host`, which is another host. */
const REDIRECT_TARGET = /^(?:\/(?![\s/\\])|https:\/\/[^\s\\]+$)/

/**
 * The page at an address that has moved: a document of its own, not the app. It names the
 * new address for a crawler (canonical, noindex) and takes a browser there at once. Its only
 * words are the address it leads to.
 */
export function redirectStub({ to, locale = 'en' }) {
  if (!REDIRECT_TARGET.test(to)) throw new Error(`${to} is not a place to send a reader`)
  const target = escapeAttribute(to)
  const canonical = escapeAttribute(to.startsWith('/') ? `${SITE}${to}` : to)
  const script = JSON.stringify(to).replace(/</g, '\\u003c')
  return [
    '<!doctype html>',
    `<html lang="${escapeAttribute(locale)}">`,
    '<head>',
    '<meta charset="utf-8">',
    `<link rel="canonical" href="${canonical}">`,
    '<meta name="robots" content="noindex">',
    `<meta http-equiv="refresh" content="0; url=${target}">`,
    `<script>location.replace(${script})</script>`,
    '</head>',
    `<body><a href="${target}">${escapeAttribute(to)}</a></body>`,
    '</html>',
    '',
  ].join('\n')
}

/**
 * Writes a stub at each redirect's old address, and returns how many it wrote. It never replaces
 * a file that is already there (a page), and never writes outside the build. One it can't write
 * is reported and left out: a redirect must never cost a deploy.
 */
export function writeRedirects(dist, redirects) {
  const root = resolve(dist)
  let written = 0
  for (const redirect of redirects) {
    try {
      const file = fileFor(root, redirect.from)
      if (!file.startsWith(root + sep)) throw new Error(`${redirect.from} is outside the build`)
      const html = redirectStub(redirect)
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, html, { flag: 'wx' })
      written += 1
    } catch (error) {
      console.error(`[prerender] ${redirect.from} has no redirect: ${reason(error)}`)
    }
  }
  return written
}

function withoutCard(route) {
  return route.card ? { ...route, image: undefined, imageAlt: undefined, card: undefined } : route
}

/**
 * The stylesheet a lazy chunk brings: the not-found page's map (NotFound.tsx).
 * index.html doesn't link it, so the page that renders it links it in its own
 * head: otherwise the first paint is unstyled and shifts when the chunk arrives.
 * Vite names it after the module that imports it.
 */
export function chunkStylesheets(dist, chunk) {
  const assets = join(dist, 'assets')
  if (!existsSync(assets)) return []
  return readdirSync(assets)
    .filter((file) => file.startsWith(`${chunk}-`) && file.endsWith('.css'))
    .map((file) => `/assets/${file}`)
}

/** What Open Graph calls each language. */
const OG_LOCALES = { en: 'en_US', ru: 'ru_RU' }

/**
 * What a Russian page preloads beside its copy: the code's strings in Russian
 * (src/i18n/russian.ts). Vite names the chunk after its module. Undefined when the
 * build has no such chunk.
 */
export function languageAssets(dist) {
  const assets = join(dist, 'assets')
  if (!existsSync(assets)) return undefined
  const strings = readdirSync(assets).find((file) => /^russian-[\w-]+\.js$/.test(file))
  return strings ? { strings: `/assets/${strings}` } : undefined
}

/** The content chunks of the last browser build, by language: its shell, and each page's by slug. Empty without a build. */
export function readContentChunks(root) {
  const file = join(root, CONTENT_CHUNKS)
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
}

/**
 * The copy a route preloads: its language's shell, and its page's own chunk when it is a
 * page (a post's copy is in the shell). Undefined when the build has no shell for the
 * language, and the page keeps the shell's preload.
 */
export function contentAssets(chunks, { locale = 'en', page }) {
  const own = chunks[locale]
  if (!own?.shell) return undefined
  return { shell: own.shell, ...(page && own.pages[page] ? { page: own.pages[page] } : {}) }
}

export function fileFor(dist, path) {
  return path === '/' ? join(dist, 'index.html') : join(dist, ...decodeURI(path).split('/').filter(Boolean), 'index.html')
}

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const dist = join(root, 'dist')
  const shellPath = join(dist, 'index.html')
  const shell = readFileSync(shellPath, 'utf8')

  // Before anything can go wrong: without the catch-all rewrite, this is what keeps
  // every address working if the rest of this script doesn't get to run.
  copyFileSync(shellPath, join(dist, '404.html'))

  const { routes, redirects, renderRoute, themeTokens, profileName, NOT_FOUND_PATH } = await import(
    /* @vite-ignore */ pathToFileURL(join(root, 'node_modules/.cache/prerender/entry-server.js')).href
  )
  const theme = themeTokens()
  const russian = languageAssets(dist)
  const chunks = readContentChunks(root)
  writeCovers(dist, routes())
  const pages = await drawCrops(dist, await drawCards(dist, routes(), { name: profileName(), tokens: theme }))

  const failed = []
  for (const route of pages) {
    try {
      const body = await renderRoute(route.path)
      const file = fileFor(dist, route.path)
      mkdirSync(dirname(file), { recursive: true })
      const language = route.locale === 'ru' ? russian : undefined
      const content = contentAssets(chunks, route)
      if (route.page && !content?.page) console.error(`[prerender] ${route.path} preloads no chunk of its own: hydration fetches it`)
      writeFileSync(file, fillShell(shell, { ...route, body, theme, language, content }))
    } catch (error) {
      failed.push(route.path)
      console.error(`[prerender] ${route.path} keeps the empty shell: ${error.message}`)
    }
  }

  const body = await renderRoute(NOT_FOUND_PATH)
  const styles = chunkStylesheets(dist, 'NotFound')
  writeFileSync(join(dist, '404.html'), fillShell(shell, { path: NOT_FOUND_PATH, body, theme, noindex: true, styles }))
  const cards = pages.filter((route) => route.card).length
  console.log(`[prerender] ${pages.length - failed.length} of ${pages.length} routes, ${cards} share cards, and 404.html`)

  try {
    const stubs = writeRedirects(dist, redirects())
    if (stubs > 0) console.log(`[prerender] ${stubs} redirects`)
  } catch (error) {
    console.error(`[prerender] no redirects: ${reason(error)}`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main()
  } catch (error) {
    console.error(`[prerender] stopped, and the site renders in the browser: ${error.stack ?? error.message}`)
  }
}

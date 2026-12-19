#!/usr/bin/env node
// =============================================================================
// Draws every share card: 1200×630, in the site's own Inter Tight and Inter, on
// the published palette. A raster, because LinkedIn, Telegram, Slack and X drop
// an SVG og:image. satori turns the text into outlines from the font files, and
// resvg paints it, so it runs anywhere Node does, Vercel included.
//
// prerender.mjs calls drawCard for every page that has no share image of its own.
// The words come from what the page publishes for search, so there is no copy
// here to keep right. A post with no cover image shows the cover the build drew
// from its body (src/content/post-cover.ts) where other cards have a description.
//
// A page with an image of its own and a focal point is drawn by drawCrop: the image cut
// to 1200×630 round that point, which a link preview would otherwise cut round the middle.
//
// The shell's card, public/og.png, is the one link to the home page unfurls with,
// and every page's fallback, so it's committed rather than drawn per build. Run
// this file to redraw it when its copy or the palette changes:
//
//   node scripts/share-cards.mjs
// =============================================================================
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))

export const WIDTH = 1200
export const HEIGHT = 630

/** What og.png says: the profile's name and headline, and the H1's thesis (facts.md, D2). */
export const SHELL_CARD = {
  name: 'Norayr Avetisyan',
  headline: 'Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows',
  thesis: 'Interfaces at scale, and the systems under them.',
}

const font = (spec) => readFileSync(require.resolve(spec))
let fonts
function loadFonts() {
  // Latin and Cyrillic, so a Russian page's card has its letters.
  // Each subset under its own name: satori keeps one file per name and weight.
  fonts ??= ['latin', 'cyrillic'].flatMap((subset) => [
    { name: `Inter Tight ${subset}`, weight: 900, style: 'normal', data: font(`@fontsource/inter-tight/files/inter-tight-${subset}-900-normal.woff`) },
    { name: `Inter ${subset}`, weight: 400, style: 'normal', data: font(`@fontsource/inter/files/inter-${subset}-400-normal.woff`) },
    { name: `Inter ${subset}`, weight: 500, style: 'normal', data: font(`@fontsource/inter/files/inter-${subset}-500-normal.woff`) },
  ])
  return fonts
}

const svgUri = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

let mark
function markUri() {
  // The card draws its own background; the favicon's backing plate would show as a box.
  mark ??= svgUri(readFileSync(join(root, 'public/norav-logo.svg'), 'utf8').replace(/<rect[^>]*\/>/, ''))
  return mark
}

const h = (type, style, children) => ({ type, props: { style, children } })
const INTER = 'Inter latin, Inter cyrillic'
const INTER_TIGHT = 'Inter Tight latin, Inter Tight cyrillic'
// The logo's viewBox is 887×359.
const markImage = () => ({ type: 'img', props: { src: markUri(), width: 109, height: 44 } })

/** The colours a card needs, from the published theme's tokens, with D5's as the fallback. */
export function paletteOf(tokens = {}) {
  return {
    background: tokens['--color-background'] ?? '#0F131E',
    ink: tokens['--color-ink'] ?? '#F1EEE8',
    accent: tokens['--color-crimson-500'] ?? '#FF6A4D',
  }
}

/** A long title steps down a size before it has to be cut. */
function titleSize(title) {
  if (title.length <= 34) return 80
  if (title.length <= 60) return 68
  return 58
}

/** The card's frame: 1200×630 with its padding inside, which satori would otherwise add. */
const frame = ({ background, ink }, extra = {}) => ({
  width: WIDTH,
  height: HEIGHT,
  display: 'flex',
  flexDirection: 'column',
  boxSizing: 'border-box',
  padding: '72px 80px',
  backgroundColor: background,
  color: ink,
  fontFamily: INTER,
  ...extra,
})

// A drawn cover is 1200×300 with a 48 px margin round its bands. Scaled so the bands
// run between the card's own margins, and set at the top, where the mark would be.
const COVER = { width: 1200, height: 300, margin: 48 }
const coverScale = (WIDTH - 160) / (COVER.width - COVER.margin * 2)
const coverImage = (svg) => ({
  type: 'img',
  props: {
    src: svgUri(svg),
    width: COVER.width * coverScale,
    height: COVER.height * coverScale,
    style: { position: 'absolute', left: 80 - COVER.margin * coverScale, top: 34 },
  },
})

/** A page's card as satori's element tree. Exported for tests. */
export function cardTree({ title, description, name, palette, cover }) {
  const { accent } = palette
  // A fixed width, or satori lays the text out on one unbroken line.
  const clamp = (lines) => ({ display: 'block', width: WIDTH - 160, lineClamp: lines, overflow: 'hidden', wordBreak: 'break-word' })
  const text = [
    h(
      'div',
      {
        ...clamp(cover ? 2 : 3),
        fontFamily: INTER_TIGHT,
        fontWeight: 900,
        fontSize: titleSize(title),
        // Room under the last line for descenders, which the clamp's overflow would clip.
        lineHeight: 1.1,
        letterSpacing: '-0.025em',
      },
      title,
    ),
    description && !cover ? h('div', { ...clamp(2), marginTop: 26, fontSize: 28, lineHeight: 1.4, opacity: 0.72 }, description) : null,
    h('div', { display: 'flex', alignItems: 'center', marginTop: 44, fontSize: 24, fontWeight: 500 }, [
      h('div', { width: 56, height: 6, borderRadius: 3, backgroundColor: accent }, []),
      h('div', { marginLeft: 18, opacity: 0.62 }, name),
      h('div', { marginLeft: 'auto', opacity: 0.62 }, 'norav.dev'),
    ]),
  ].filter(Boolean)

  if (cover) {
    return h('div', frame(palette, { position: 'relative', justifyContent: 'flex-end' }), [
      coverImage(cover),
      h('div', { display: 'flex', flexDirection: 'column' }, text),
    ])
  }
  return h('div', frame(palette, { justifyContent: 'space-between' }), [markImage(), h('div', { display: 'flex', flexDirection: 'column' }, text)])
}

/** The shell's card, og.png, as satori's element tree: the name, large, over the headline. */
export function shellCardTree({ palette, card = SHELL_CARD }) {
  return h('div', frame(palette), [
    markImage(),
    h(
      'div',
      { marginTop: 'auto', fontFamily: INTER_TIGHT, fontWeight: 900, fontSize: 104, lineHeight: 0.98, letterSpacing: '-0.03em' },
      card.name,
    ),
    h('div', { marginTop: 28, fontWeight: 500, fontSize: 31, lineHeight: 1.3, opacity: 0.86 }, card.headline),
    h('div', { display: 'flex', alignItems: 'center', marginTop: 44, fontSize: 24, lineHeight: 1.2 }, [
      h('div', { width: 56, height: 6, borderRadius: 3, backgroundColor: palette.accent }, []),
      h('div', { marginLeft: 18, opacity: 0.62 }, card.thesis),
      h('div', { marginLeft: 'auto', opacity: 0.62 }, 'norav.dev'),
    ]),
  ])
}

const IMAGE_TYPES = [
  ['image/png', (bytes) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ['image/jpeg', (bytes) => bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))],
  ['image/gif', (bytes) => ['GIF87a', 'GIF89a'].includes(bytes.toString('latin1', 0, 6))],
]

/**
 * A picture's bytes as a data URI of the type they are, not the type a server said.
 * resvg draws these three and nothing else: a WebP, an AVIF or an SVG would come out as an empty card.
 */
export function imageUri(bytes) {
  const type = IMAGE_TYPES.find(([, is]) => is(bytes))?.[0]
  if (!type) throw new Error('the image is not a PNG, JPEG or GIF file, the types the card renderer draws')
  return `data:${type};base64,${bytes.toString('base64')}`
}

/** resvg skips a picture it can't decode without saying so, so a probe draws it small and looks for any ink. */
function assertDecodes(uri) {
  const probe = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="16" height="16"><image width="16" height="16" xlink:href="${uri}"/></svg>`
  const { pixels } = new Resvg(probe).render()
  if (!pixels.some((value, index) => index % 4 === 3 && value > 0)) throw new Error('the image can’t be decoded, or is wholly transparent')
}

/** An image filling the card, cut round `focus`, an object-position such as "30% 20%". Exported for tests. */
export function cropTree({ image, focus }) {
  const size = { width: WIDTH, height: HEIGHT }
  return h('div', { ...size, display: 'flex' }, [
    { type: 'img', props: { src: image, ...size, style: { ...size, objectFit: 'cover', objectPosition: focus } } },
  ])
}

async function render(tree) {
  const svg = await satori(tree, { width: WIDTH, height: HEIGHT, fonts: loadFonts() })
  return new Resvg(svg, { fitTo: { mode: 'width', value: WIDTH } }).render().asPng()
}

/** One page's card, as PNG bytes. */
export async function drawCard({ title, description = '', name, palette, cover }) {
  return render(cardTree({ title, description, name, palette, cover }))
}

/** A page's own image, as bytes, cut to the card's size round its focal point: PNG bytes. */
export async function drawCrop({ image, focus }) {
  const uri = imageUri(image)
  assertDecodes(uri)
  return render(cropTree({ image: uri, focus }))
}

/** The shell's card, as PNG bytes. */
export async function drawShellCard({ palette }) {
  return render(shellCardTree({ palette }))
}

/** The palette the site bakes, so og.png matches the cards the build draws. */
function bakedPalette() {
  const snapshot = JSON.parse(readFileSync(join(root, 'src/content/snapshot.en.json'), 'utf8'))
  return paletteOf(snapshot.settings?.theme?.tokens)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = join(root, 'public/og.png')
  writeFileSync(out, await drawShellCard({ palette: bakedPalette() }))
  process.stdout.write(`[share-card] wrote ${out}\n`)
}

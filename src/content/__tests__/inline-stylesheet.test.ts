import { describe, expect, it } from 'vitest'
import {
  carriesStylesheet,
  inlineStylesheet,
  leadsWithPicture,
  linkStylesheet,
  suitsFirstPaint,
} from '../../../scripts/inline-stylesheet.mjs'

/** The head as Vite writes it: its own script and stylesheet last, the copy's preload after them. */
const BUILT = `<!doctype html>
<html lang="en" class="dark">
  <head>
    <link rel="icon" type="image/svg+xml" href="/norav-logo.svg" />
    <title>Norayr</title>
    <script type="application/ld+json">{"@type":"Person"}</script>
    <script type="module" crossorigin src="/assets/index-a1.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-b2.css">
    <link rel="modulepreload" crossorigin href="/assets/content.en-c3c3c3c3.js">
  </head>
  <body><div id="root"></div></body>
</html>`

const CSS = ':root{--color-background:#010123}body{margin:0}'

describe('inlineStylesheet', () => {
  it('writes the stylesheet into the head, ahead of the module script, so the first paint asks for nothing', () => {
    const html = inlineStylesheet(BUILT, '/assets/index-b2.css', CSS)
    expect(html).toContain(`<style>${CSS}</style>`)
    expect(html.indexOf('<style>')).toBeLessThan(html.indexOf('<script type="module"'))
    expect(html.indexOf('</style>')).toBeLessThan(html.indexOf('</head>'))
  })

  it("keeps the link, disabled, so the browser doesn't fetch it and a lazy chunk's preload finds it there", () => {
    const html = inlineStylesheet(BUILT, '/assets/index-b2.css', CSS)
    expect(html).toContain('<link rel="stylesheet" crossorigin href="/assets/index-b2.css" disabled>')
    expect(html).not.toContain('<link rel="stylesheet" crossorigin href="/assets/index-b2.css">')
  })

  it('leaves every other tag where it was', () => {
    const html = inlineStylesheet(BUILT, '/assets/index-b2.css', CSS)
    const others = (text: string) => text.match(/<(?:link|script|title)\b[^>]*>/g)!.filter((tag) => !tag.includes('index-b2.css'))
    expect(others(html)).toEqual(others(BUILT))
  })

  it("refuses a stylesheet the page doesn't link", () => {
    expect(() => inlineStylesheet(BUILT, '/assets/index-zz.css', CSS)).toThrow(/doesn't link \/assets\/index-zz\.css/)
  })

  it('refuses a stylesheet that would end its own element early', () => {
    expect(() => inlineStylesheet(BUILT, '/assets/index-b2.css', 'a::after{content:"</STYLE>"}')).toThrow(/<\/style/)
  })
})

describe('carriesStylesheet', () => {
  it('holds for a page whose head carries the stylesheet ahead of its module script', () => {
    expect(carriesStylesheet(inlineStylesheet(BUILT, '/assets/index-b2.css', CSS))).toBe(true)
  })

  it('fails a page that links the site stylesheet instead', () => {
    expect(carriesStylesheet(BUILT)).toBe(false)
  })

  it('fails a page that carries the stylesheet and still links it, which would load it twice', () => {
    const both = BUILT.replace('<script type="module"', `<style>${CSS}</style>\n    <script type="module"`)
    expect(carriesStylesheet(both)).toBe(false)
  })

  it('fails a page whose stylesheet comes after its module script', () => {
    const late = BUILT.replace('<link rel="stylesheet" crossorigin href="/assets/index-b2.css">', `<style>${CSS}</style>`)
    expect(carriesStylesheet(late)).toBe(false)
  })

  it("reads only the head, so a style inside the page itself doesn't count", () => {
    const inBody = BUILT.replace('<link rel="stylesheet" crossorigin href="/assets/index-b2.css">', '').replace(
      '<div id="root"></div>',
      `<div id="root"><svg><style>${CSS}</style></svg></div>`,
    )
    expect(carriesStylesheet(inBody)).toBe(false)
  })

  it("doesn't mind a lazy chunk's stylesheet, such as the not-found page's map", () => {
    const withChunk = inlineStylesheet(BUILT, '/assets/index-b2.css', CSS).replace(
      '</head>',
      '<link rel="stylesheet" crossorigin href="/assets/NotFound-d4.css">\n  </head>',
    )
    expect(carriesStylesheet(withChunk)).toBe(true)
  })
})

/** What React writes into the body for an `<img fetchPriority="high">`. */
const PICTURE = '<link rel="preload" as="image" href="/assets/img/me.webp" fetchPriority="high"/>'

describe('leadsWithPicture', () => {
  it('holds for a page that asks for a picture first, at high priority', () => {
    expect(leadsWithPicture(`<div id="root">${PICTURE}<main><img src="/assets/img/me.webp"></main></div>`)).toBe(true)
  })

  it("doesn't hold for a picture asked for at the usual priority, or only as an image", () => {
    expect(leadsWithPicture('<link rel="preload" as="image" href="/assets/img/me.webp"/>')).toBe(false)
    expect(leadsWithPicture('<main><img src="/assets/img/me.webp" fetchPriority="high"></main>')).toBe(false)
  })
})

describe('linkStylesheet', () => {
  it('gives the page back the head Vite built: the link enabled, and no style', () => {
    expect(linkStylesheet(inlineStylesheet(BUILT, '/assets/index-b2.css', CSS))).toBe(BUILT)
  })

  it('refuses a page that carries no stylesheet to link', () => {
    expect(() => linkStylesheet(BUILT)).toThrow(/carries no stylesheet/)
  })
})

describe('suitsFirstPaint', () => {
  const inlined = inlineStylesheet(BUILT, '/assets/index-b2.css', CSS)
  const withPicture = (html: string) => html.replace('<body><div id="root">', `<body><div id="root">${PICTURE}`)

  it('wants the stylesheet in the head of a page whose first paint is text', () => {
    expect(suitsFirstPaint(inlined)).toBe(true)
    expect(suitsFirstPaint(BUILT)).toBe(false)
  })

  it('wants the stylesheet linked from a page whose first paint is a picture, so the head stays small', () => {
    expect(suitsFirstPaint(withPicture(BUILT))).toBe(true)
    expect(suitsFirstPaint(withPicture(inlined))).toBe(false)
  })
})

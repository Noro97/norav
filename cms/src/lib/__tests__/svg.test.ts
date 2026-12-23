import { describe, expect, it } from 'vitest'
import { inspectSvg } from '../svg'

const svg = (attrs: string, body = '<path d="M0 0h1v1z"/>') =>
  Buffer.from(`<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${attrs}>${body}</svg>`)

describe('inspectSvg', () => {
  it('accepts what an illustration tool exports, namespaces and all', () => {
    expect(inspectSvg(svg('width="1024" height="1024" viewBox="0 0 1024 1024"'))).toEqual({
      width: 1024,
      height: 1024,
    })
  })

  it('falls back to the viewBox when the size is relative or missing', () => {
    expect(inspectSvg(svg('width="100%" viewBox="213.04 340.99 454.49 544.64"'))).toEqual({
      width: 454,
      height: 545,
    })
    expect(inspectSvg(svg(''))).toEqual({ width: null, height: null })
  })

  it('keeps embedded raster images and in-document links', () => {
    const body = '<use xlink:href="#a"/><use href=""/><image href="data:image/png;base64,AAAA"/>'
    expect(inspectSvg(svg('viewBox="0 0 10 10"', body)).problem).toBeUndefined()
  })

  it('keeps an animation of the drawing itself, and text written with character references', () => {
    const body = '<rect><animate attributeName="opacity" to="0"/></rect><text>&#1055;&#x440;&#8212;</text>'
    expect(inspectSvg(svg('viewBox="0 0 10 10"', body)).problem).toBeUndefined()
  })

  // Each of these ran its script when the file was opened in Chromium.
  it('refuses UTF-16, where the text a browser reads is not the text checked here', () => {
    const utf16 = (text: string) => Buffer.from(text, 'utf16le')
    const file = Buffer.concat([
      Buffer.from([0xff, 0xfe]),
      utf16('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><!--'),
      Buffer.from('<svg >'),
      utf16('--></svg>'),
    ])
    expect(inspectSvg(file).problem).toContain('encoding')
  })

  it.each([
    ['an event handler', '<!DOCTYPE svg [<!ATTLIST svg onload CDATA "alert(1)">]>', ''],
    ['a link', '<!DOCTYPE svg [<!ATTLIST a href CDATA "javascript:alert(1)">]>', '<a><rect/></a>'],
  ])('refuses %s that a document type gives to an element', (_name, doctype, body) => {
    const file = Buffer.from(`${doctype}<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`)
    expect(inspectSvg(file).problem).toContain('default attributes')
  })

  it('keeps the document type an older Illustrator writes', () => {
    const doctype = '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">'
    expect(inspectSvg(Buffer.from(`${doctype}<svg xmlns="http://www.w3.org/2000/svg"/>`)).problem).toBeUndefined()
  })

  it.each([
    ['UTF-8', undefined],
    ['iso-8859-1', undefined],
    ['utf-7', 'encoding'],
    ['iso-2022-jp', 'encoding'],
  ])('reads a file that says it is %s only when its text is what is checked', (encoding, named) => {
    const file = Buffer.from(`<?xml version="1.0" encoding="${encoding}"?><svg xmlns="http://www.w3.org/2000/svg"/>`)
    const { problem } = inspectSvg(file)
    if (named) expect(problem).toContain(named)
    else expect(problem).toBeUndefined()
  })

  it.each([
    ['<script>alert(1)</script>', 'script'],
    ['<rect onload="alert(1)"/>', 'event handler'],
    ['<a href="javascript:alert(1)"><rect/></a>', 'javascript:'],
    ['<image href="data:image/svg+xml;base64,AAAA"/>', 'data:'],
    ['<image href="https://tracker.example/pixel.png"/>', 'another site'],
    ['<foreignObject><div/></foreignObject>', 'foreignObject'],
    ['<x:script xmlns:x="http://www.w3.org/2000/svg">alert(1)</x:script>', 'script'],
    ['<script/>', 'script'],
    ['<h:iframe xmlns:h="http://www.w3.org/1999/xhtml" srcdoc="x"/>', 'HTML'],
    ['<h:iframe xmlns:h="http://www.w3.org/1999/&#120;html" srcdoc="x"/>', 'HTML'],
    ['<a href="&#106;avascript:alert(1)"><rect/></a>', 'javascript:'],
    ['<a href="&#x6A;ava&#10;script:alert(1)"><rect/></a>', 'javascript:'],
    ['<a href="java\nscript:alert(1)"><rect/></a>', 'javascript:'],
    ['<a title=\'href="#\' xlink:href="javascript:alert(1)"><rect/></a>', 'javascript:'],
    ['<image href="&#104;ttps://tracker.example/pixel.png"/>', 'another site'],
    ['<a href="mailto:someone@example.com"><rect/></a>', 'out of the file'],
    ['<a href="#a"><animate attributeName="href" to="javascript:alert(1)"/></a>', 'animated link'],
    ['<a href="#a"><set attributeName="xlink:&#104;ref" to="javascript:alert(1)"/></a>', 'animated link'],
    ['<?xml-stylesheet type="text/xsl" href="#style"?>', 'stylesheet'],
    ['<a xml:base="javascript:alert(1)//" href="#x"><rect/></a>', 'base address'],
  ])('refuses %s', (body, named) => {
    expect(inspectSvg(svg('viewBox="0 0 10 10"', body)).problem).toContain(named)
  })

  it('refuses a file that is not an SVG at all', () => {
    expect(inspectSvg(Buffer.from('<html></html>')).problem).toMatch(/<svg>/)
  })
})

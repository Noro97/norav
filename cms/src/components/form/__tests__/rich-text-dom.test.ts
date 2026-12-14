// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { elementToRichText, richTextToFragment } from '../rich-text-dom'

/** A box holding markup as a browser's contenteditable might write it. */
function box(html: string): HTMLElement {
  const element = document.createElement('div')
  element.innerHTML = html
  return element
}

describe('the rich text box', () => {
  it('builds stored text as nodes and reads it back the same', () => {
    const stored = 'Built <strong>fast</strong>, <em>kept</em> <a href="/work#case">simple</a>.<br>Two lines.'
    const element = document.createElement('div')
    element.appendChild(richTextToFragment(stored, document))
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/work#case')
    expect(elementToRichText(element)).toBe(stored)
  })

  it('keeps what a browser wrote in its own words to the allowed subset', () => {
    expect(elementToRichText(box('<b>Bold</b> and <i>slanted</i>'))).toBe('<strong>Bold</strong> and <em>slanted</em>')
    expect(elementToRichText(box('<div>One</div><div>Two</div>'))).toBe('One<br>Two')
    expect(elementToRichText(box('<span style="color:red">Pasted</span>&nbsp;text'))).toBe('Pasted text')
  })

  it('drops scripts, styles and attributes, and escapes what is typed', () => {
    expect(elementToRichText(box('Hi<script>alert(1)</script><style>p{}</style>'))).toBe('Hi')
    expect(elementToRichText(box('<strong onclick="x()">Hi</strong>'))).toBe('<strong>Hi</strong>')
    expect(elementToRichText(box('1 &lt; 2 &amp; &lt;b&gt;'))).toBe('1 &lt; 2 &amp; &lt;b&gt;')
  })

  it('never puts a link inside a link, and drops a link with no address', () => {
    expect(elementToRichText(box('<a href="/a">out <a href="/b">in</a></a>'))).not.toMatch(/<a[^>]*>[^<]*<a/)
    expect(elementToRichText(box('<a>No address</a>'))).toBe('No address')
  })

  it('merges neighbouring marks so the same words store the same way', () => {
    expect(elementToRichText(box('<b>Bo</b><strong>ld</strong><br><br>'))).toBe('<strong>Bold</strong>')
  })
})

import { describe, expect, it } from 'vitest'
import { paragraphsOf, plainText } from '../plain-text'

describe('paragraphsOf', () => {
  it('keeps a post body’s paragraphs, headings and list items apart, without tags', () => {
    const html = '<h2>A heading</h2><p>One <strong>bold</strong> line.</p>\n<ul><li>First</li><li>Second</li></ul><p>Line<br>break</p>'
    expect(paragraphsOf(html)).toBe('A heading\n\nOne bold line.\n\nFirst\n\nSecond\n\nLine\n\nbreak')
  })

  it('decodes the common entities once, and has nothing for an empty body', () => {
    expect(paragraphsOf('<p>Tom &amp; Jerry &lt;3&nbsp;&quot;x&quot; &amp;lt;</p>')).toBe('Tom & Jerry <3 "x" &lt;')
    expect(paragraphsOf('<p></p>')).toBe('')
  })
})

describe('plainText', () => {
  it('makes one line of words', () => {
    expect(plainText('<p>A</p>\n<p>B  c</p>')).toBe('A B c')
  })
})

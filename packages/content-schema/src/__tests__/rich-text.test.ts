import { describe, expect, it } from 'vitest'
import { richText } from '../field-values'
import { parseRichText, richTextToPlain, serializeRichText } from '../rich-text'

const field = richText({ max: 200 })
const problemsOf = (value: string) => {
  const result = field.safeParse(value)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}

describe('rich text', () => {
  it('reads plain text as itself, so a text field can switch with no migration', () => {
    for (const plain of ['Hiring a senior engineer?', 'R&D, 3 < 4 and 5 > 2', 'Fish & chips — <3', '']) {
      expect(problemsOf(plain)).toEqual([])
      expect(richTextToPlain(plain)).toBe(plain)
    }
  })

  it('reads the four tags and the four entities', () => {
    const value = 'A <strong>bold</strong> and <em>quiet</em> line<br>with <a href="/work#demos">a link</a> &amp; &lt;more&gt;'
    expect(parseRichText(value)).toEqual({
      problems: [],
      hrefs: ['/work#demos'],
      nodes: [
        { type: 'text', text: 'A ' },
        { type: 'strong', children: [{ type: 'text', text: 'bold' }] },
        { type: 'text', text: ' and ' },
        { type: 'em', children: [{ type: 'text', text: 'quiet' }] },
        { type: 'text', text: ' line' },
        { type: 'br' },
        { type: 'text', text: 'with ' },
        { type: 'link', href: '/work#demos', children: [{ type: 'text', text: 'a link' }] },
        { type: 'text', text: ' & <more>' },
      ],
    })
    expect(richTextToPlain(value)).toBe('A bold and quiet line\nwith a link & <more>')
  })

  it('writes back exactly what it reads', () => {
    const value = '<strong>Bold <em>and both</em></strong><br><a href="https://example.com/?a=1&amp;b=&quot;2&quot;">x</a> &amp; &lt;'
    expect(serializeRichText(parseRichText(value).nodes)).toBe(value)
  })

  it('refuses every other tag, so a script or an event handler never reaches the database', () => {
    for (const value of ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '<a href="/x" onclick="y">x</a>', '<b>old bold</b>', '<!-- note -->', '<p>para</p>']) {
      expect(problemsOf(value).length, value).toBeGreaterThan(0)
    }
  })

  it('checks every link with the link rule', () => {
    expect(problemsOf('<a href="javascript:alert(1)">x</a>')[0]).toMatch(/goes nowhere useful/)
    expect(problemsOf('<a href="//evil.example">x</a>')[0]).toMatch(/goes nowhere useful/)
    expect(problemsOf('<a href="">x</a>')[0]).toMatch(/goes nowhere useful/)
    expect(problemsOf('<a href="#faq">x</a> <a href="/cv">y</a> <a href="https://github.com">z</a>')).toEqual([])
  })

  it('refuses unbalanced markup and a link in a link, and still shows every word', () => {
    expect(parseRichText('<strong>open').problems).toEqual(['A <strong> is never closed.'])
    expect(parseRichText('close</em>').problems).toEqual(['A closing </em> has nothing open to close.'])
    expect(parseRichText('<a href="/a">x <a href="/b">y</a></a>').problems).toContain('A link cannot sit inside another link.')
    expect(richTextToPlain('<strong>open')).toBe('open')
  })

  it('counts the words a reader sees against the limit, not the markup', () => {
    const short = richText({ max: 10 })
    expect(short.safeParse('<strong>0123456789</strong>').success).toBe(true)
    expect(short.safeParse('01234567890').success).toBe(false)
    expect(richText({ max: 10, required: true }).safeParse('<em> </em>').success).toBe(false)
  })
})

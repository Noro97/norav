import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PageHead, SITE } from '../PageHead'

const content = vi.hoisted(() => ({ page: {} as Record<string, unknown>, locale: 'en' }))
vi.mock('../ContentProvider', () => ({
  useContent: () => ({
    locale: content.locale,
    snapshot: { pages: [{ slug: 'contact', seo: {}, blocks: [], ...content.page }] },
  }),
}))

const canonical = () => document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href
const ogUrl = () => document.head.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.content
const alternates = () => document.head.querySelectorAll('link[rel="alternate"][hreflang]').length

afterEach(() => {
  document.head.innerHTML = ''
})

const head = (page: Record<string, unknown>, locale = 'en', slug = 'contact') => {
  content.page = page
  content.locale = locale
  render(<PageHead slug={slug} languages={['en', 'ru']} />)
}

describe('PageHead', () => {
  it('writes the page’s own address and its translations, when it names no canonical', () => {
    head({})
    expect(canonical()).toBe(`${SITE}/contact`)
    expect(ogUrl()).toBe(`${SITE}/contact`)
    expect(alternates()).toBe(3)
  })

  it('writes the canonical a page names, as an address on the site, and no alternates', () => {
    head({ canonical: '/work/proof' })
    expect(canonical()).toBe(`${SITE}/work/proof`)
    expect(ogUrl()).toBe(`${SITE}/work/proof`)
    expect(alternates()).toBe(0)
  })

  it('writes a canonical in the page’s language as it is', () => {
    head({ canonical: '/ru/work/proof' }, 'ru')
    expect(canonical()).toBe(`${SITE}/ru/work/proof`)
  })

  it('writes an https canonical as it is', () => {
    head({ canonical: 'https://example.com/elsewhere' })
    expect(canonical()).toBe('https://example.com/elsewhere')
    expect(ogUrl()).toBe('https://example.com/elsewhere')
    expect(alternates()).toBe(0)
  })

  it('names no alternates on the Lab’s pages, which are English only', () => {
    head({}, 'en', 'lab/thermal')
    expect(canonical()).toBe(`${SITE}/lab/thermal`)
    expect(alternates()).toBe(0)
  })

  it('takes down the alternates a page before it left behind', () => {
    document.head.innerHTML = '<link rel="alternate" hreflang="en" href="https://norav.dev/"><link rel="alternate" hreflang="ru" href="https://norav.dev/ru">'
    head({ canonical: '/work/proof' })
    expect(alternates()).toBe(0)
  })
})

import { describe, expect, it } from 'vitest'
import { resolveContentLinks, resolveLink } from '../links'

const anchorPages = new Map([
  ['contact', 'contact'],
  ['overview', 'work'],
  ['hero', 'home'],
])
const pages = new Set(['home', 'contact', 'work', 'writing'])

describe('resolveContentLinks', () => {
  it('turns a link to a section into the route of its page, in the reader’s language', () => {
    const content = { primaryHref: '#contact', ctaHref: '#overview', items: [{ href: '#hero' }] }
    expect(resolveContentLinks(content, anchorPages, pages, 'en')).toEqual({
      primaryHref: '/contact',
      ctaHref: '/work',
      items: [{ href: '/' }],
    })
    expect(resolveContentLinks(content, anchorPages, pages, 'ru').primaryHref).toBe('/ru/contact')
  })

  it('gives a path to a published page the language prefix', () => {
    expect(resolveContentLinks({ href: '/writing' }, anchorPages, pages, 'ru').href).toBe('/ru/writing')
  })

  it('leaves everything that is not a link to this site alone', () => {
    const content = {
      href: 'https://github.com/Noro97',
      cvHref: '/Norayr_Avetisyan_CV.pdf',
      mailHref: 'mailto:hi@norav.dev',
      unknown: { href: '#nowhere' },
      // Not a link field: a colour is a hash too.
      accent: '#9AE316',
      title: '#contact is not a link here',
    }
    expect(resolveContentLinks(content, anchorPages, pages, 'ru')).toEqual(content)
  })

  it("resolves a list's line under it, `linkHref`, like any other content link (S29)", () => {
    expect(resolveContentLinks({ linkHref: '/work' }, anchorPages, pages, 'ru').linkHref).toBe('/ru/work')
  })
})

describe('resolveLink', () => {
  it("keeps a section of a published page on its path, in the reader's language (S30)", () => {
    expect(resolveLink('/work#demos', anchorPages, pages, 'ru')).toBe('/ru/work#demos')
    expect(resolveLink('/work#demos', anchorPages, pages, 'en')).toBe('/work#demos')
    expect(resolveLink('/cv#page=2', anchorPages, pages, 'ru')).toBe('/cv#page=2')
  })

  it('resolves one link the way content links are, for a setting that holds one', () => {
    expect(resolveLink('/work', anchorPages, pages, 'ru')).toBe('/ru/work')
    expect(resolveLink('/work', anchorPages, pages, 'en')).toBe('/work')
    expect(resolveLink('#contact', anchorPages, pages, 'ru')).toBe('/ru/contact')
    expect(resolveLink('/cv', anchorPages, pages, 'ru')).toBe('/cv')
  })
})

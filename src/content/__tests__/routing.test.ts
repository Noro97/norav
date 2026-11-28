import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LOCALES } from '@norav/content-schema'
import { DEFAULT_LOCALE, HOME_SLUG, hrefFor, PUBLISHED_LOCALES, readPath } from '../routing'

describe('readPath', () => {
  it('reads the root as the home page in English', () => {
    expect(readPath('/')).toEqual({ locale: 'en', slug: HOME_SLUG })
    expect(readPath('')).toEqual({ locale: 'en', slug: HOME_SLUG })
  })

  it('reads a nested slug', () => {
    expect(readPath('/work/merch')).toEqual({ locale: 'en', slug: 'work/merch' })
  })

  it('takes the language off the front', () => {
    expect(readPath('/ru')).toEqual({ locale: 'ru', slug: HOME_SLUG })
    expect(readPath('/ru/work/merch')).toEqual({ locale: 'ru', slug: 'work/merch' })
  })

  it('ignores a trailing slash', () => {
    expect(readPath('/work/merch/')).toEqual({ locale: 'en', slug: 'work/merch' })
    expect(readPath('/ru/')).toEqual({ locale: 'ru', slug: HOME_SLUG })
  })

  it('treats an unknown first segment as part of the slug', () => {
    // Otherwise a page the CMS calls "de" would be read as a language nobody
    // configured, and 404 instead of rendering.
    expect(readPath('/de/about')).toEqual({ locale: 'en', slug: 'de/about' })
  })
})

describe('hrefFor', () => {
  it('is the inverse of readPath', () => {
    for (const path of ['/', '/work/merch', '/ru', '/ru/work/merch']) {
      const address = readPath(path)
      expect(hrefFor(address.slug, address.locale)).toBe(path === '' ? '/' : path)
    }
  })

  it('leaves the default language unprefixed', () => {
    expect(hrefFor(HOME_SLUG, 'en')).toBe('/')
    expect(hrefFor('work/proof', 'en')).toBe('/work/proof')
  })

  it('prefixes the other one', () => {
    expect(hrefFor(HOME_SLUG, 'ru')).toBe('/ru')
    expect(hrefFor('work/proof', 'ru')).toBe('/ru/work/proof')
  })
})

describe('the languages the site serves', () => {
  const redirects = (JSON.parse(readFileSync(resolve(__dirname, '../../../vercel.json'), 'utf8')) as {
    redirects: { source: string }[]
  }).redirects.map((redirect) => redirect.source)

  it('always include English, and nothing the schema does not know', () => {
    expect(PUBLISHED_LOCALES).toContain(DEFAULT_LOCALE)
    expect(PUBLISHED_LOCALES.every((locale) => LOCALES.includes(locale))).toBe(true)
  })

  it.each(LOCALES.filter((locale) => locale !== DEFAULT_LOCALE))(
    'redirect /%s home exactly while it is not served',
    (locale) => {
      const redirected = redirects.includes(`/${locale}`) && redirects.includes(`/${locale}/:path*`)
      expect(redirected).toBe(!PUBLISHED_LOCALES.includes(locale))
    },
  )
})


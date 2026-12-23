import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LOCALES, SOURCE_LOCALE } from '@norav/content-schema/locales'
import { FIXED_REDIRECTS } from '@norav/content-schema/redirects'

interface VercelRedirect {
  source: string
  destination: string
  permanent: boolean
}

const { redirects } = JSON.parse(readFileSync(resolve(__dirname, '../../vercel.json'), 'utf8')) as { redirects: VercelRedirect[] }

/** The pair that sends an unpublished language home (routing.test.ts), not a redirect the CMS needs to know. */
const GATES = LOCALES.filter((locale) => locale !== SOURCE_LOCALE).flatMap((locale) => [`/${locale}`, `/${locale}/:path*`])

/** Vercel matches a source to the letter, so one that takes a trailing slash too says so with this. */
const OPTIONAL_SLASH = '{/}?'
const isPattern = (source: string) => source.endsWith('/(.*)')

describe('the redirects vercel.json owns', () => {
  it('are the ones the CMS lists and refuses as a "from"', () => {
    const owned = redirects
      .filter((redirect) => !GATES.includes(redirect.source))
      .map(({ source, destination, permanent }) => ({ from: source.replace(OPTIONAL_SLASH, ''), to: destination, permanent }))
    expect(FIXED_REDIRECTS).toEqual(owned)
  })

  it('answer an address with a trailing slash as they do without one', () => {
    const exact = redirects.map(({ source }) => source).filter((source) => !GATES.includes(source) && !isPattern(source))
    expect(exact.filter((source) => !source.endsWith(OPTIONAL_SLASH))).toEqual([])
  })
})

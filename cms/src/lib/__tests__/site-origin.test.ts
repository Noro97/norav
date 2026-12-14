import { describe, expect, it } from 'vitest'
import { canonicalSiteOrigin, LOCAL_SITE_ORIGIN, previewSiteOrigin, siteOrigins } from '../site-origin'

describe('site origins', () => {
  it('reads the allowlist as a list, trimmed and without trailing slashes', () => {
    expect(siteOrigins(' https://norav.dev/ , http://localhost:5173,')).toEqual([
      'https://norav.dev',
      'http://localhost:5173',
    ])
    expect(siteOrigins(undefined)).toEqual([])
    expect(siteOrigins('')).toEqual([])
  })

  it('takes the first entry as the canonical one, and falls back when there is none', () => {
    expect(canonicalSiteOrigin('https://norav.dev,http://localhost:5173')).toBe('https://norav.dev')
    expect(canonicalSiteOrigin(undefined)).toBe('https://norav.dev')
    expect(canonicalSiteOrigin(' ', 'http://localhost:5173')).toBe('http://localhost:5173')
  })

  it('previews the canonical site in production and a local one anywhere else', () => {
    const list = 'https://norav.dev,http://localhost:4173'
    expect(previewSiteOrigin(list, true)).toBe('https://norav.dev')
    expect(previewSiteOrigin(list, false)).toBe('http://localhost:4173')
    expect(previewSiteOrigin('https://norav.dev,http://site.localhost:8080', false)).toBe('http://site.localhost:8080')
    expect(previewSiteOrigin('https://norav.dev', false)).toBe(LOCAL_SITE_ORIGIN)
    expect(previewSiteOrigin(undefined, false)).toBe(LOCAL_SITE_ORIGIN)
  })
})

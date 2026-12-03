import { describe, expect, it } from 'vitest'
import { canonicalSiteOrigin, siteOrigins } from '../site-origin'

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
})

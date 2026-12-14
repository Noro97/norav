import { describe, expect, it } from 'vitest'
import { contentSecurityPolicy, makeNonce } from '../csp'
import { coarseLocation, describeDevice } from '../user-agent'

const directives = (policy: string) =>
  new Map(policy.split('; ').map((part) => {
    const [name, ...values] = part.split(' ')
    return [name!, values] as const
  }))

describe('the admin’s content security policy', () => {
  it('runs only scripts that carry the nonce, and what they load', () => {
    const policy = directives(contentSecurityPolicy({ nonce: 'abc123', development: false, siteOrigin: 'https://norav.dev' }))
    expect(policy.get('script-src')).toEqual(["'self'", "'nonce-abc123'", "'strict-dynamic'"])
    expect(policy.get('object-src')).toEqual(["'none'"])
    expect(policy.get('base-uri')).toEqual(["'self'"])
    expect(policy.get('frame-ancestors')).toEqual(["'self'"])
    expect(policy.has('upgrade-insecure-requests')).toBe(true)
  })

  it('lets the preview frame the site, and uploads reach Vercel Blob', () => {
    const policy = directives(contentSecurityPolicy({ nonce: 'n', development: false, siteOrigin: 'https://norav.dev,http://localhost:5173' }))
    expect(policy.get('frame-src')).toEqual(["'self'", 'https://norav.dev', 'http://localhost:5173'])
    expect(policy.get('connect-src')).toEqual(["'self'", 'https://vercel.com', 'https://*.public.blob.vercel-storage.com'])
  })

  it('lets next dev evaluate modules and reload over its websocket, and frames the local site', () => {
    const policy = directives(contentSecurityPolicy({ nonce: 'n', development: true, siteOrigin: undefined }))
    expect(policy.get('script-src')).toContain("'unsafe-eval'")
    expect(policy.get('connect-src')).toContain('ws:')
    expect(policy.get('frame-src')).toEqual(["'self'", 'https://norav.dev', 'http://localhost:5173'])
    expect(policy.has('upgrade-insecure-requests')).toBe(false)
  })

  it('makes a fresh nonce each time', () => {
    const first = makeNonce()
    expect(first).toMatch(/^[A-Za-z0-9+/]{22}==$/)
    expect(makeNonce()).not.toBe(first)
  })
})

describe('describing a session', () => {
  it('names the browser and the system', () => {
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1')).toBe('Safari on iPhone')
    expect(describeDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')).toBe('Chrome on macOS')
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0')).toBe('Edge on Windows')
    expect(describeDevice('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0')).toBe('Firefox on Linux')
    expect(describeDevice('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) YaBrowser/24.10 Mobile Safari/537.36')).toBe('Yandex Browser on Android')
    expect(describeDevice('curl/8.7.1')).toBe('curl')
    expect(describeDevice(null)).toBe('Unknown device')
  })

  it('reads a coarse place from Vercel’s headers, and nothing elsewhere', () => {
    expect(coarseLocation(new Headers({ 'x-vercel-ip-city': 'S%C3%A3o%20Paulo', 'x-vercel-ip-country': 'BR' }))).toBe('São Paulo, BR')
    expect(coarseLocation(new Headers({ 'x-vercel-ip-country': 'AM' }))).toBe('AM')
    expect(coarseLocation(new Headers({ 'x-vercel-ip-city': '%E0%A4%A' }))).toBe('%E0%A4%A')
    expect(coarseLocation(new Headers())).toBeNull()
  })
})

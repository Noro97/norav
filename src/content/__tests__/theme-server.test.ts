import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readToken, setServerTokens } from '@/content/theme'

// The prerender has no document. A hook that read the fallback there while the browser read the
// published token rendered two colours for one attribute, and hydration kept the server's.
describe('readToken on the server', () => {
  beforeEach(() => vi.stubGlobal('document', undefined))
  afterEach(() => {
    vi.unstubAllGlobals()
    setServerTokens({})
  })

  it('reads the published palette the server was given, not the fallback', () => {
    setServerTokens({ '--color-crimson-500': '#338316' })
    expect(readToken('--color-crimson-500', '#FF6A4D')).toBe('#338316')
  })

  it('falls back only for a token the palette lacks', () => {
    setServerTokens({ '--color-crimson-500': '#338316' })
    expect(readToken('--color-card', '#111521')).toBe('#111521')
  })
})

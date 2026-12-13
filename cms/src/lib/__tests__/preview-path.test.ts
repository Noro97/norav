import { describe, expect, it } from 'vitest'
import { previewPath } from '../pages'

describe('the address a preview opens', () => {
  it('opens the page being edited, and the root for the home page', () => {
    expect(previewPath('work/norav')).toBe('/work/norav')
    expect(previewPath('home')).toBe('')
  })

  // The site has no page at /site: it's the footer under every page.
  it('opens the home page for `site`, the footer every page ends with', () => {
    expect(previewPath('site')).toBe('')
  })

  it('opens the home page for anything that is not a slug', () => {
    expect(previewPath(undefined)).toBe('')
    expect(previewPath(42)).toBe('')
    expect(previewPath('//evil.example')).toBe('')
    expect(previewPath('work/')).toBe('')
  })
})

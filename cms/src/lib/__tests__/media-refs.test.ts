import { describe, expect, it } from 'vitest'
import { mediaDisplaySrc, mediaRefId, mediaThumbnailSrc, resolveMediaRefs, toMediaRef } from '../media-refs'

const ID = '3a4985e1-f895-419c-8025-9d8bd9ad5095'
const GONE = '00000000-0000-4000-8000-000000000000'
const URLS = new Map([[ID, 'https://blob.example/media/crown.svg']])

describe('media references', () => {
  it('round-trips an id, and ignores anything that is not exactly a reference', () => {
    expect(mediaRefId(toMediaRef(ID))).toBe(ID)
    expect(mediaRefId(`media:${ID}?v=2`)).toBeNull()
    expect(mediaRefId('https://blob.example/media/crown.svg')).toBeNull()
    expect(mediaRefId('/assets/illustrations/omnigrid.svg')).toBeNull()
    expect(mediaRefId(42)).toBeNull()
  })

  it('shows a reference through the admin redirect, wherever the site is', () => {
    expect(mediaDisplaySrc(toMediaRef(ID))).toBe(`/api/admin/media/${ID}/file`)
    expect(mediaDisplaySrc(toMediaRef(ID), 'http://localhost:5173')).toBe(`/api/admin/media/${ID}/file`)
  })

  it("shows a path into the site's public folder from the site, not from the admin", () => {
    // Resolved against the admin's own origin, /og/work.png is cms.norav.dev/og/work.png: a broken image.
    expect(mediaDisplaySrc('/og/work.png', 'https://norav.dev')).toBe('https://norav.dev/og/work.png')
    expect(mediaDisplaySrc('/lab/aero.webp', 'http://localhost:5173')).toBe('http://localhost:5173/lab/aero.webp')
  })

  it('takes the site from the build, and falls back to norav.dev', () => {
    const saved = process.env.SITE_CANONICAL_ORIGIN
    try {
      delete process.env.SITE_CANONICAL_ORIGIN
      expect(mediaDisplaySrc('/og/work.png')).toBe('https://norav.dev/og/work.png')
      process.env.SITE_CANONICAL_ORIGIN = 'http://localhost:5173'
      expect(mediaDisplaySrc('/og/work.png')).toBe('http://localhost:5173/og/work.png')
    } finally {
      if (saved === undefined) delete process.env.SITE_CANONICAL_ORIGIN
      else process.env.SITE_CANONICAL_ORIGIN = saved
    }
  })

  it('leaves an absolute address as it is, protocol-relative ones included', () => {
    const site = 'https://norav.dev'
    expect(mediaDisplaySrc('https://blob.example/media/crown.svg', site)).toBe('https://blob.example/media/crown.svg')
    expect(mediaDisplaySrc('http://localhost:3300/api/public/media/a.png', site)).toBe(
      'http://localhost:3300/api/public/media/a.png',
    )
    expect(mediaDisplaySrc('//cdn.example/a.png', site)).toBe('//cdn.example/a.png')
    // Browsers read a backslash after the first slash as a second slash.
    expect(mediaDisplaySrc('/\\cdn.example/a.png', site)).toBe('/\\cdn.example/a.png')
    expect(mediaDisplaySrc('', site)).toBe('')
  })

  it('gives a repeater row a thumbnail for any image it can show, and none for anything else', () => {
    const site = 'https://norav.dev'
    expect(mediaThumbnailSrc(toMediaRef(ID), site)).toBe(`/api/admin/media/${ID}/file`)
    expect(mediaThumbnailSrc('https://blob.example/media/crown.svg', site)).toBe('https://blob.example/media/crown.svg')
    expect(mediaThumbnailSrc('/work/figures/merchforge.webp', site)).toBe('https://norav.dev/work/figures/merchforge.webp')
    expect(mediaThumbnailSrc('/cv.pdf', site)).toBeNull()
    expect(mediaThumbnailSrc('https://blob.example/cv.PDF', site)).toBeNull()
    expect(mediaThumbnailSrc('//cdn.example/a.png', site)).toBeNull()
    expect(mediaThumbnailSrc('Aero', site)).toBeNull()
    expect(mediaThumbnailSrc('', site)).toBeNull()
    expect(mediaThumbnailSrc(42, site)).toBeNull()
  })

  it('resolves references wherever they sit, and leaves every other value alone', () => {
    const content = {
      title: 'Impact',
      badges: [{ image: toMediaRef(ID), rarity: 'rare' }, { image: '/assets/legacy.svg', rarity: 'epic' }],
      count: 3,
    }
    expect(resolveMediaRefs(content, URLS)).toEqual({
      value: {
        title: 'Impact',
        badges: [
          { image: 'https://blob.example/media/crown.svg', rarity: 'rare' },
          { image: '/assets/legacy.svg', rarity: 'epic' },
        ],
        count: 3,
      },
      missing: [],
    })
  })

  it('reports a reference to a file that is gone, with the path to it', () => {
    const { missing } = resolveMediaRefs({ tiles: [{}, { image: toMediaRef(GONE) }] }, URLS)
    expect(missing).toEqual([{ path: 'tiles.1.image', id: GONE }])
  })
})

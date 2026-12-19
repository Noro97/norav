import { describe, expect, it } from 'vitest'
import { getAtPath } from '../paths'
import { BLOCK_REGISTRY, validateBlockContent, validateBlockSettings } from '../blocks'
import { pickLocalized } from '../define-block'

/** The sections S33 brought back. Each one must work in the admin from its defaults alone. */
const TYPES = [
  'cta_banner',
  'metrics',
  'tech_marquee',
  'capabilities',
  'process',
  'compare_table',
  'tool_stack',
  'gallery',
  'bento_grid',
  'projects_intro',
] as const

describe('the sections S33 brought back', () => {
  it.each(TYPES)('%s is registered, repeatable, and its defaults validate', (type) => {
    const block = BLOCK_REGISTRY[type]
    expect(block.singleton).toBe(false)
    expect(block.tier).toBe(1)
    expect(validateBlockContent(type, block.defaults.content)).toMatchObject({ ok: true })
    expect(validateBlockSettings(type, block.defaults.settings)).toMatchObject({ ok: true })
  })

  it.each(TYPES)('%s has a form control for every value it stores', (type) => {
    const block = BLOCK_REGISTRY[type]
    const described = new Set(block.form.map((field) => `${field.source ?? 'content'}.${field.field}`))
    const stored = [
      ...Object.keys(block.defaults.content as object).map((key) => `content.${key}`),
      ...Object.keys(block.defaults.settings as object).map((key) => `settings.${key}`),
    ]
    expect(stored.filter((key) => !described.has(key))).toEqual([])
  })

  it.each(TYPES)('%s gives a translator only its words', (type) => {
    const block = BLOCK_REGISTRY[type]
    const localized = pickLocalized(block.form, block.defaults.content) as Record<string, unknown>
    // Links, pictures, sizes and switches are the same in every language.
    for (const path of ['primaryHref', 'tiles.0.size', 'tiles.0.href', 'tiles.0.image', 'tiles.0.live', 'images.0.image', 'rows.0.a', 'tools.0.mark']) {
      expect(getAtPath(localized, path)).toBeUndefined()
    }
  })

  it('refuses a link that runs a script, in every link field', () => {
    const bad = 'javascript:alert(1)'
    expect(validateBlockSettings('cta_banner', { primaryHref: bad })).toMatchObject({ ok: false })
    expect(validateBlockSettings('projects_intro', { linkHref: bad })).toMatchObject({ ok: false })
    const tile = { ...BLOCK_REGISTRY.bento_grid.defaults.content.tiles[0], href: bad }
    expect(validateBlockContent('bento_grid', { ...BLOCK_REGISTRY.bento_grid.defaults.content, tiles: [tile] })).toMatchObject({ ok: false })
    const picture = { ...BLOCK_REGISTRY.gallery.defaults.content.images[0], href: bad }
    expect(validateBlockContent('gallery', { ...BLOCK_REGISTRY.gallery.defaults.content, images: [picture] })).toMatchObject({ ok: false })
  })

  it('refuses a picture that names another host by a path', () => {
    const picture = { ...BLOCK_REGISTRY.gallery.defaults.content.images[0], image: '//evil.example/x.webp' }
    expect(validateBlockContent('gallery', { ...BLOCK_REGISTRY.gallery.defaults.content, images: [picture] })).toMatchObject({ ok: false })
  })

  it('accepts a library reference and a site file as a picture', () => {
    const tiles = [
      { ...BLOCK_REGISTRY.bento_grid.defaults.content.tiles[0], image: 'media:0b8f6a1e-2c3d-4e5f-8a9b-0c1d2e3f4a5b' },
      { ...BLOCK_REGISTRY.bento_grid.defaults.content.tiles[0], image: '/assets/work/omnigrid-v2.webp' },
    ]
    expect(validateBlockContent('bento_grid', { ...BLOCK_REGISTRY.bento_grid.defaults.content, tiles })).toMatchObject({ ok: true })
  })

  it('still takes a work intro saved with the picture it had before the radar, and drops it', () => {
    const result = validateBlockSettings('projects_intro', { image: '/shot.webp', linkHref: '/work#demos' })
    expect(result).toMatchObject({ ok: true })
    expect(result).toHaveProperty('data', { linkHref: '/work#demos' })
  })

  it('fills the settings a block was saved without', () => {
    const result = validateBlockSettings('cta_banner', {})
    expect(result).toMatchObject({ ok: true, data: { primaryHref: '/contact', secondaryHref: '', tone: 'raised' } })
  })
})

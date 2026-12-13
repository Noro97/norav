import { describe, expect, it } from 'vitest'
import { validateBlockContent, validateBlockSettings, workIndexBlock } from '../blocks'
import type { WorkIndexContent, WorkIndexSettings } from '../blocks'

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

const list = (items: Record<string, unknown>[]) => ({ ...workIndexBlock.defaults.content, items })

const itemOf = (item: Record<string, unknown>) => {
  const result = validateBlockContent('work_index', list([item]))
  return result.ok ? (result.data as WorkIndexContent).items[0] : result.issues
}

describe('work list (S28)', () => {
  describe('its layout', () => {
    it('stays rows for a list saved before the setting, so a merge changes nothing published', () => {
      const result = validateBlockSettings('work_index', {})
      expect(result.ok && (result.data as WorkIndexSettings).layout).toBe('rows')
    })

    it('takes cards', () => {
      const result = validateBlockSettings('work_index', { layout: 'cards' })
      expect(result.ok && (result.data as WorkIndexSettings).layout).toBe('cards')
    })

    it('refuses a layout the site does not draw', () => {
      expect(validateBlockSettings('work_index', { layout: 'carousel' })).toMatchObject({ ok: false })
    })

    it('is chosen in the form, once for every language', () => {
      expect(workIndexBlock.form.find((field) => field.field === 'layout')).toMatchObject({
        control: 'select',
        source: 'settings',
        localized: false,
      })
    })
  })

  describe("each card's picture", () => {
    it('is absent from an item saved before the field, so publish adds nothing to it', () => {
      expect(itemOf({ page: 'work/proof' })).toEqual({ page: 'work/proof' })
    })

    it("treats the form's empty choice as none", () => {
      expect(itemOf({ page: 'work/proof', image: '' })).toEqual({ page: 'work/proof' })
    })

    it.each([
      [`media:${ID}`, 'a library image, before publish resolves it'],
      ['https://store.public.blob.vercel-storage.com/media/shot.webp', 'the address publish resolves a library image to'],
      ['http://localhost:3300/api/public/media/shot.webp', 'a library image on the local setup'],
      ['/assets/case-studies/norav/validation-v1.webp', "a file in the site's own folder"],
    ])('takes %s, %s', (image) => {
      expect(itemOf({ page: 'work/norav', image })).toEqual({ page: 'work/norav', image })
    })

    it.each([
      ['//example.com/x.webp', 'a path that names another host'],
      ['/\\example.com/x.webp', 'a backslash a browser reads as a slash'],
      ['/\t/example.com/x.webp', 'a tab a browser drops before it reads the address'],
      ['/assets/a b.webp', 'a space'],
      ['javascript:alert(1)', 'a script'],
      ['data:image/svg+xml,<svg/>', 'inline data'],
      ['assets/x.webp', 'a relative path'],
      ['media:not-an-id', 'a reference that names no library entry'],
    ])('refuses %s, %s', (image) => {
      expect(itemOf({ page: 'work/norav', image })).toEqual([
        expect.objectContaining({ path: 'items.0.image', message: expect.stringMatching(/picture/) }),
      ])
    })

    it('keeps the size publish copies from the library', () => {
      const item = { page: 'work/norav', image: `media:${ID}`, width: 1600, height: 1000 }
      expect(itemOf(item)).toEqual(item)
    })

    it('is a media control in the form, once for every language', () => {
      const items = workIndexBlock.form.find((field) => field.field === 'items')
      expect(items?.fields?.find((field) => field.field === 'image')).toMatchObject({ control: 'media', localized: false })
    })
  })
})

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

    it('takes tiles, the smaller cards two across (S30)', () => {
      const result = validateBlockSettings('work_index', { layout: 'tiles' })
      expect(result.ok && (result.data as WorkIndexSettings).layout).toBe('tiles')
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

    it('offers each layout the site draws in the form', () => {
      const field = workIndexBlock.form.find((candidate) => candidate.field === 'layout') as { options: { value: string }[] }
      expect(field.options.map((option) => option.value)).toEqual(['rows', 'cards', 'tiles'])
    })
  })

  describe("the side a card's picture takes", () => {
    const sideOf = (settings: Record<string, unknown>) => {
      const result = validateBlockSettings('work_index', { layout: 'cards', ...settings })
      return result.ok ? (result.data as WorkIndexSettings).pictureSide : result.issues
    }

    it('is absent from a list saved before the setting, so publish adds nothing and the picture stands on the right', () => {
      expect(sideOf({})).toBeUndefined()
    })

    it("treats the form's first choice as the left", () => {
      expect(sideOf({ pictureSide: '' })).toBeUndefined()
    })

    it.each(['left', 'right', 'alternate'])('takes %s', (side) => {
      expect(sideOf({ pictureSide: side })).toBe(side)
    })

    it('refuses a side the site does not draw', () => {
      expect(validateBlockSettings('work_index', { layout: 'cards', pictureSide: 'top' })).toMatchObject({ ok: false })
    })

    it('is offered only while the list draws cards, once for every language', () => {
      expect(workIndexBlock.form.find((field) => field.field === 'pictureSide')).toMatchObject({
        control: 'select',
        source: 'settings',
        localized: false,
        when: { field: 'layout', is: 'cards', source: 'settings' },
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

describe('work list: a line under it that links elsewhere (S29)', () => {
  const contentOf = (extra: Record<string, unknown>) => validateBlockContent('work_index', { ...list([{ page: 'work/proof' }]), ...extra })

  it('is absent from a list saved before the fields, so publish adds nothing to it', () => {
    const result = contentOf({})
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data).not.toHaveProperty('linkLabel')
      expect(result.data).not.toHaveProperty('linkHref')
    }
  })

  it.each([
    ['/work', 'a page of this site'],
    ['/work/', 'a page with its trailing slash'],
    ['https://github.com/Noro97', 'a full address'],
    ['#demos', "a section's anchor, which the site turns into its page"],
    ['', "a field the admin saves cleared, which means no line"],
  ])('takes the link %s, %s', (linkHref) => {
    const result = contentOf({ linkLabel: 'Four demos you can run in the browser', linkHref })
    expect(result.ok && (result.data as WorkIndexContent).linkHref).toBe(linkHref)
  })

  it.each([
    ['//example.com', 'a path that names another host'],
    ['/\\example.com', 'a backslash a browser reads as a slash'],
    ['/\t/example.com', 'a tab a browser drops'],
    ['javascript:alert(1)', 'a script'],
    ['data:text/html,<p>x</p>', 'a page made of the link itself'],
    ['http://example.com', 'an address that isn’t https'],
    ['work', 'a relative path'],
    ['#', 'an anchor with no name'],
  ])('refuses the link %s, %s', (linkHref) => {
    expect(contentOf({ linkLabel: 'More', linkHref })).toMatchObject({
      ok: false,
      issues: [expect.objectContaining({ path: 'linkHref' })],
    })
  })

  it('keeps the words short enough for one line', () => {
    expect(contentOf({ linkLabel: 'x'.repeat(81), linkHref: '/work' })).toMatchObject({ ok: false })
  })

  it('edits the words per language and the link once for every language', () => {
    expect(workIndexBlock.form.find((field) => field.field === 'linkLabel')).toMatchObject({ control: 'text' })
    expect(workIndexBlock.form.find((field) => field.field === 'linkLabel')?.localized).not.toBe(false)
    expect(workIndexBlock.form.find((field) => field.field === 'linkHref')).toMatchObject({ control: 'text', localized: false })
  })
})

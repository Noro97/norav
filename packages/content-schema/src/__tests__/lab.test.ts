import { describe, expect, it } from 'vitest'
import { labCarouselBlock, labTeaserBlock, validateBlockContent, validateBlockSettings } from '../blocks'
import { labCollection, listCollectionDefinitions, validateEntryContent, validateEntryData } from '../collections'

const row = { href: '/lab/thermal', poster: '/assets/lab/thermal-v1.webp' }

describe('lab collection', () => {
  it('accepts its own defaults, so a new row can be created and saved', () => {
    expect(validateEntryData('lab', labCollection.defaults.data)).toMatchObject({ ok: true })
    expect(validateEntryContent('lab', labCollection.defaults.content)).toMatchObject({ ok: true })
  })

  it('is listed for the admin, with a form for every field it stores', () => {
    const lab = listCollectionDefinitions().find((definition) => definition.key === 'lab')
    expect(lab?.titleField).toBe('title')
    expect(lab?.form.map((field) => field.field).sort()).toEqual(['group', 'href', 'line', 'poster', 'title'])
  })

  it('leads only into the Lab or to a full address', () => {
    expect(validateEntryData('lab', row)).toMatchObject({ ok: true })
    expect(validateEntryData('lab', { ...row, href: 'https://norav.dev/lab/#thermal' })).toMatchObject({ ok: true })
    // A page of this site belongs in the menu, not here.
    const local = validateEntryData('lab', { ...row, href: '/work' })
    expect(local.ok).toBe(false)
    if (!local.ok) expect(local.issues[0]?.path).toBe('href')
    expect(validateEntryData('lab', { ...row, href: '' })).toMatchObject({ ok: false })
  })

  it('files a row under one of the index\'s two groups, and reads a row written before groups as unfiled', () => {
    for (const group of ['projects', 'games']) expect(validateEntryData('lab', { ...row, group })).toMatchObject({ ok: true })
    // WebGL went on 2026-12-15, and migration 0069 moved its rows.
    for (const group of ['tools', 'webgl']) expect(validateEntryData('lab', { ...row, group })).toMatchObject({ ok: false })
    // The v51 rows have no group: they must still save, or no one could edit them before migration 0067.
    expect(validateEntryData('lab', row)).toMatchObject({ ok: true })
    expect(labCollection.form.find((field) => field.field === 'group')?.options?.map((option) => option.value)).toEqual(['projects', 'games'])
  })

  it('needs a title and its one line', () => {
    expect(validateEntryContent('lab', { title: 'Optic Lab', line: 'A camera on the bench.' })).toMatchObject({ ok: true })
    expect(validateEntryContent('lab', { title: '', line: 'A camera on the bench.' })).toMatchObject({ ok: false })
    expect(validateEntryContent('lab', { title: 'Optic Lab', line: 'x'.repeat(200) })).toMatchObject({ ok: true })
    expect(validateEntryContent('lab', { title: 'Optic Lab', line: 'x'.repeat(201) })).toMatchObject({ ok: false })
  })

  it('keeps the link and the media out of translation', () => {
    const shared = labCollection.form.filter((field) => field.localized === false).map((field) => field.field)
    expect(shared.sort()).toEqual(['group', 'href', 'poster'])
  })
})

describe('lab_teaser block', () => {
  it('accepts its own defaults', () => {
    expect(validateBlockContent('lab_teaser', labTeaserBlock.defaults.content)).toMatchObject({ ok: true })
    expect(validateBlockSettings('lab_teaser', labTeaserBlock.defaults.settings)).toMatchObject({ ok: true })
  })

  it('shows between one and six exhibits, as a whole number', () => {
    for (const count of [0, 7, 2.5]) {
      expect(validateBlockSettings('lab_teaser', { count, linkHref: '/lab/' })).toMatchObject({ ok: false })
    }
    expect(validateBlockSettings('lab_teaser', { count: 6, linkHref: '/lab/' })).toMatchObject({ ok: true })
  })

  it('needs its link text, because the link is the way into the Lab', () => {
    const content = { ...labTeaserBlock.defaults.content, linkLabel: '' }
    expect(validateBlockContent('lab_teaser', content)).toMatchObject({ ok: false })
  })

  it('takes an optional plate and its caption, and adds neither to a teaser without them', () => {
    const settings = { ...labTeaserBlock.defaults.settings, plate: '/assets/plates/lab-v1.webp' }
    expect(validateBlockSettings('lab_teaser', settings)).toMatchObject({ ok: true })
    const content = { ...labTeaserBlock.defaults.content, plateCaption: 'Generated image' }
    expect(validateBlockContent('lab_teaser', content)).toMatchObject({ ok: true })
    // No default: publishing a teaser that has none must not write one in.
    const plain = validateBlockSettings('lab_teaser', labTeaserBlock.defaults.settings)
    expect(plain.ok && 'plate' in (plain.data as object)).toBe(false)
    expect(validateBlockContent('lab_teaser', { ...content, plateCaption: 'x'.repeat(81) })).toMatchObject({ ok: false })
    expect(labTeaserBlock.form.find((field) => field.field === 'plate')).toMatchObject({ control: 'media', source: 'settings' })
  })

  it('appears once per page and points the editor at the collection', () => {
    expect(labTeaserBlock.singleton).toBe(true)
    expect(labTeaserBlock.form.find((field) => field.control === 'collection')?.collection).toBe('lab')
  })
})

describe('lab_carousel block', () => {
  it('accepts its own defaults', () => {
    expect(validateBlockContent('lab_carousel', labCarouselBlock.defaults.content)).toMatchObject({ ok: true })
    expect(validateBlockSettings('lab_carousel', labCarouselBlock.defaults.settings)).toMatchObject({ ok: true })
  })

  it('needs its title and its button, and can go without the line', () => {
    const content = { title: 'Experiments', description: '', linkLabel: 'Open the Lab' }
    expect(validateBlockContent('lab_carousel', content)).toMatchObject({ ok: true })
    expect(validateBlockContent('lab_carousel', { ...content, title: '' })).toMatchObject({ ok: false })
    expect(validateBlockContent('lab_carousel', { ...content, linkLabel: '' })).toMatchObject({ ok: false })
  })

  it('appears once per page and points the editor at the collection', () => {
    expect(labCarouselBlock.singleton).toBe(true)
    expect(labCarouselBlock.form.find((field) => field.control === 'collection')?.collection).toBe('lab')
  })
})

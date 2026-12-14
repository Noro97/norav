import { describe, expect, it } from 'vitest'
import type { FormField } from '../define-block'
import type { Snapshot } from '../snapshot'
import { applySectionPatch, isPreviewMessage, PREVIEW_CHANNEL, sectionPatch } from '../preview-protocol'

const form: FormField[] = [
  { field: 'title', label: 'Title', control: 'text' },
  { field: 'photo', label: 'Photo', control: 'media' },
  { field: 'cta', label: 'Button', control: 'group', fields: [{ field: 'label', label: 'Label', control: 'text' }] },
  {
    field: 'items',
    label: 'Items',
    control: 'repeater',
    fields: [
      { field: 'name', label: 'Name', control: 'text' },
      { field: 'card', label: 'Card', control: 'reference' },
    ],
  },
  { field: 'layout', label: 'Layout', control: 'select', source: 'settings' },
]

function snapshotWith(content: Record<string, unknown>, settings: Record<string, unknown> = {}): Snapshot {
  return {
    version: 1,
    publishedAt: '2026-12-14T00:00:00.000Z',
    checksum: 'c',
    locale: 'en',
    settings: {},
    collections: {},
    pages: [
      { slug: 'home', seo: {}, blocks: [{ id: 'other', type: 'hero', anchorId: null, content: { title: 'Kept' }, settings: {} }] },
      { slug: 'about', seo: {}, blocks: [{ id: 'b1', type: 'list', anchorId: null, content, settings }] },
    ],
  }
}

describe('sectionPatch', () => {
  it('takes every value the site draws as stored, from content and settings, and leaves files and references to the save', () => {
    const patch = sectionPatch(
      'b1',
      form,
      { title: 'Hello', photo: 'media-1', cta: { label: 'Go' }, items: [{ name: 'A', card: 'post-1' }, { name: 'B' }] },
      { layout: 'cards' },
    )
    expect(patch).toEqual({
      id: 'b1',
      content: [
        { path: 'title', value: 'Hello' },
        { path: 'cta.label', value: 'Go' },
        { path: 'items.0.name', value: 'A' },
        { path: 'items.1.name', value: 'B' },
      ],
      settings: [{ path: 'layout', value: 'cards' }],
      rows: { content: [{ path: 'items', length: 2 }], settings: [] },
    })
  })

  it('skips a field the draft has no value for', () => {
    expect(sectionPatch('b1', form, {}, {}).content).toEqual([])
  })
})

describe('applySectionPatch', () => {
  it('lays the form over its section and leaves every other section as it was', () => {
    const base = snapshotWith({ title: 'Old', photo: { src: '/a.jpg' }, items: [{ name: 'A' }] }, { layout: 'rows' })
    const next = applySectionPatch(base, {
      id: 'b1',
      content: [
        { path: 'title', value: 'New' },
        { path: 'items.0.name', value: 'A2' },
      ],
      settings: [{ path: 'layout', value: 'cards' }],
    })
    const block = next.pages[1]?.blocks[0]
    expect(block?.content).toEqual({ title: 'New', photo: { src: '/a.jpg' }, items: [{ name: 'A2' }] })
    expect(block?.settings).toEqual({ layout: 'cards' })
    expect(next.pages[0]).toBe(base.pages[0])
    expect(base.pages[1]?.blocks[0]?.content.title).toBe('Old')
  })

  it('draws no row the snapshot does not have yet', () => {
    const base = snapshotWith({ items: [{ name: 'A' }] })
    const next = applySectionPatch(base, {
      id: 'b1',
      content: [
        { path: 'items.1.name', value: 'B' },
        { path: 'cta.label', value: 'Go' },
      ],
      settings: [],
    })
    expect(next.pages[1]?.blocks[0]?.content).toEqual({ items: [{ name: 'A' }] })
  })

  it('drops a row deleted in the form at once, with the lists inside it', () => {
    const base = snapshotWith({ items: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] })
    const patch = sectionPatch('b1', form, { items: [{ name: 'A' }, { name: 'C' }] }, {})
    expect(applySectionPatch(base, patch).pages[1]?.blocks[0]?.content).toEqual({ items: [{ name: 'A' }, { name: 'C' }] })

    const nested = snapshotWith({ groups: [{ rows: [{ x: 1 }, { x: 2 }] }, { rows: [{ x: 3 }] }] })
    const cut = applySectionPatch(nested, {
      id: 'b1',
      content: [],
      settings: [],
      rows: {
        content: [
          { path: 'groups', length: 1 },
          { path: 'groups.0.rows', length: 1 },
          { path: 'groups.1.rows', length: 0 },
        ],
        settings: [],
      },
    })
    expect(cut.pages[1]?.blocks[0]?.content).toEqual({ groups: [{ rows: [{ x: 1 }] }] })
  })

  it('returns the same snapshot for no patch, or for a section that is not in it', () => {
    const base = snapshotWith({})
    expect(applySectionPatch(base, null)).toBe(base)
    expect(applySectionPatch(base, { id: 'missing', content: [{ path: 'title', value: 'x' }], settings: [] })).toBe(base)
  })
})

describe('isPreviewMessage', () => {
  it('knows its own channel and nothing else', () => {
    expect(isPreviewMessage({ channel: PREVIEW_CHANNEL, type: 'ready' })).toBe(true)
    expect(isPreviewMessage({ type: 'ready' })).toBe(false)
    expect(isPreviewMessage('ready')).toBe(false)
    expect(isPreviewMessage(null)).toBe(false)
  })
})

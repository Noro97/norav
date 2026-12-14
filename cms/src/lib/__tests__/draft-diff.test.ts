import { describe, expect, it } from 'vitest'
import type { FormField } from '@norav/content-schema'
import {
  displayValue,
  fieldLabel,
  leafDifferences,
  otherLocalesWithDifferences,
  refusal,
  reloaded,
  sameValue,
} from '../draft-diff'

const form: FormField[] = [
  { field: 'title', label: 'Title', control: 'text' },
  {
    field: 'items',
    label: 'Items',
    control: 'repeater',
    fields: [
      { field: 'name', label: 'Name', control: 'text' },
      { field: 'link', label: 'Link', control: 'group', fields: [{ field: 'href', label: 'Address', control: 'text' }] },
    ],
  },
]

describe('sameValue', () => {
  it('compares deeply, and counts an empty field and a missing one as the same', () => {
    expect(sameValue({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true)
    expect(sameValue({ a: '' }, {})).toBe(true)
    expect(sameValue(null, undefined)).toBe(true)
    expect(sameValue([1], [1, 2])).toBe(false)
    expect(sameValue('x', '')).toBe(false)
  })
})

describe('leafDifferences', () => {
  it('lists each leaf that differs by its path', () => {
    const mine = { title: 'Mine', items: [{ name: 'One', link: { href: '/a' } }, { name: 'Two' }] }
    const theirs = { title: 'Theirs', items: [{ name: 'One', link: { href: '/b' } }, { name: 'Two' }] }
    expect(leafDifferences(mine, theirs)).toEqual([
      { path: 'title', mine: 'Mine', theirs: 'Theirs' },
      { path: 'items.0.link.href', mine: '/a', theirs: '/b' },
    ])
  })

  it('treats a list that grew or shrank as one difference', () => {
    expect(leafDifferences({ items: [1, 2] }, { items: [1] })).toEqual([{ path: 'items', mine: [1, 2], theirs: [1] }])
    expect(leafDifferences({ a: 1 }, { a: 1 })).toEqual([])
  })
})

describe('fieldLabel', () => {
  it('reads a path as the form names it, rows counted from one', () => {
    expect(fieldLabel(form, 'title')).toBe('Title')
    expect(fieldLabel(form, 'items.2.name')).toBe('Items 3 › Name')
    expect(fieldLabel(form, 'items.0.link.href')).toBe('Items 1 › Link › Address')
  })

  it('falls back to the path where the form says nothing', () => {
    expect(fieldLabel(form, 'unknown.path')).toBe('unknown.path')
    expect(fieldLabel(form, 'items.1.extra')).toBe('Items 2 › extra')
  })
})

describe('displayValue', () => {
  it('shows a value as a person reads it', () => {
    expect(displayValue('')).toBe('(empty)')
    expect(displayValue(true)).toBe('On')
    expect(displayValue('text')).toBe('text')
    expect(displayValue({ a: 1 })).toBe('{\n  "a": 1\n}')
  })
})

describe('otherLocalesWithDifferences', () => {
  it('names the other languages whose typed text the saved version lacks', () => {
    const mine = { en: { title: 'Mine' }, ru: { title: 'Моё' }, hy: { title: 'Same' } }
    const theirs = { en: { title: 'Theirs' }, ru: { title: 'Их' }, hy: { title: 'Same' } }
    expect(otherLocalesWithDifferences(mine, theirs, 'en')).toEqual(['ru'])
    expect(otherLocalesWithDifferences(mine, theirs, 'ru')).toEqual(['en'])
    expect(otherLocalesWithDifferences({ en: { title: 'A' } }, { en: { title: 'A' } }, 'ru')).toEqual([])
  })
})

describe('sameValue on empty structures', () => {
  it('takes an empty link, list or group as the same as a missing one', () => {
    expect(sameValue({ href: '' }, undefined)).toBe(true)
    expect(sameValue([], undefined)).toBe(true)
    expect(sameValue({}, null)).toBe(true)
    expect(sameValue({ cta: { href: '', label: '' } }, {})).toBe(true)
  })

  it('still sees anything typed', () => {
    expect(sameValue({ href: '/cv' }, undefined)).toBe(false)
    expect(sameValue([''], undefined)).toBe(false)
    expect(sameValue(0, undefined)).toBe(false)
  })
})

describe('refusal and reloaded', () => {
  const base = { title: 'Theirs', body: 'Theirs' }

  it('holds nothing extra the first time a save is refused', () => {
    expect(refusal(null, { title: 'Mine', body: 'Mine' })).toEqual({ kind: 'refused' })
    expect(reloaded({ kind: 'refused' }, { title: 'Mine', body: 'Mine' }, base)).toEqual({
      kind: 'reloaded',
      mine: { title: 'Mine', body: 'Mine' },
      base,
    })
  })

  it('keeps the text not yet brought back through a second refusal', () => {
    const held = { kind: 'reloaded' as const, mine: { title: 'Mine', body: 'Mine' }, base }
    // The person brought back the title, then saved into another newer version.
    const draft = { title: 'Mine', body: 'Theirs' }
    const refused = refusal(held, draft)
    expect(refused).toEqual({ kind: 'refused', carried: { title: 'Mine', body: 'Mine' } })

    const newer = { title: 'Newest', body: 'Newest' }
    expect(reloaded(refused, draft, newer)).toEqual({ kind: 'reloaded', mine: { title: 'Mine', body: 'Mine' }, base: newer })
  })

  it('lets what was typed after the reload win over the held text', () => {
    const held = { kind: 'reloaded' as const, mine: { title: 'Mine', body: 'Mine' }, base }
    const refused = refusal(held, { title: 'Typed later', body: 'Theirs' })
    expect(refused).toEqual({ kind: 'refused', carried: { title: 'Typed later', body: 'Mine' } })
  })
})

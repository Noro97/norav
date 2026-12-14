import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { BLOCK_REGISTRY, listBlockDefinitions, validateBlockContent } from '../blocks'
import { pickLocalized, type FormField } from '../define-block'
import {
  galleryItems,
  hexColor,
  isoDate,
  linkValue,
  parseReference,
  referenceTo,
  slugify,
  slugValue,
  tagList,
} from '../field-values'
import { conditionHolds, withSchemaRules } from '../form-rules'
import { mergeLocale } from '../locales'

const ok = (schema: z.ZodType, value: unknown) => schema.safeParse(value).success
const ID = '0b6f1c1e-5f43-4c9a-9a57-1c1e5f434c9a'

describe('the new field kinds', () => {
  it('link: both halves or neither, and the href passes the link rule', () => {
    const link = linkValue()
    expect(ok(link, { label: '', href: '' })).toBe(true)
    expect(ok(link, { label: 'Work', href: '/work#demos' })).toBe(true)
    expect(ok(link, { label: 'Work', href: '' })).toBe(false)
    expect(ok(link, { label: '', href: '/work' })).toBe(false)
    expect(ok(link, { label: 'x', href: 'javascript:alert(1)' })).toBe(false)
    expect(ok(linkValue({ required: true }), { label: '', href: '' })).toBe(false)
  })

  it('date, colour and slug take their own shape, and empty only when optional', () => {
    expect(ok(isoDate(), '2026-12-14')).toBe(true)
    expect(ok(isoDate(), '2026-02-30')).toBe(false)
    expect(ok(isoDate(), '')).toBe(true)
    expect(ok(isoDate({ required: true }), '')).toBe(false)
    expect(ok(hexColor(), '#FF6A4D')).toBe(true)
    expect(ok(hexColor(), 'coral')).toBe(false)
    expect(ok(slugValue(), 'proof-app')).toBe(true)
    expect(ok(slugValue(), 'Proof App')).toBe(false)
    expect(slugify('  Proof App, 2024! ')).toBe('proof-app-2024')
  })

  it('tags: each once, from the list when there is one', () => {
    expect(ok(tagList(), ['react', 'node'])).toBe(true)
    expect(ok(tagList(), ['react', 'react'])).toBe(false)
    expect(ok(tagList({ options: ['a', 'b'] }), ['a'])).toBe(true)
    expect(ok(tagList({ options: ['a', 'b'] }), ['c'])).toBe(false)
  })

  it('reference: an id of an allowed kind, or the item publish resolved it to', () => {
    const toPage = referenceTo(['page'])
    expect(ok(toPage, `page:${ID}`)).toBe(true)
    expect(ok(toPage, `post:${ID}`)).toBe(false)
    expect(ok(toPage, '')).toBe(true)
    expect(ok(referenceTo(['page'], { required: true }), '')).toBe(false)
    expect(ok(toPage, { ref: `page:${ID}`, kind: 'page', title: 'Work', text: '', href: '/work', image: '' })).toBe(true)
    expect(ok(toPage, { ref: `post:${ID}`, kind: 'page', title: 'Work', text: '', href: '/work', image: '' })).toBe(false)
    expect(parseReference(`ENTRY:${ID.toUpperCase()}`)).toEqual({ kind: 'entry', id: ID })
  })

  it('gallery: every picture says what it shows', () => {
    const gallery = galleryItems({ min: 1 })
    expect(ok(gallery, [{ image: '/a.webp', alt: 'A desk', caption: '' }])).toBe(true)
    expect(ok(gallery, [{ image: '/a.webp', alt: ' ', caption: '' }])).toBe(false)
    expect(ok(gallery, [])).toBe(false)
  })
})

describe('what a translator owns', () => {
  const form: FormField[] = [
    { field: 'cta', control: 'link', label: 'Button' },
    { field: 'shots', control: 'gallery', label: 'Pictures' },
    { field: 'day', control: 'date', label: 'Day' },
    { field: 'tint', control: 'color', label: 'Tint' },
    { field: 'from', control: 'reference', label: 'From', to: ['post'] },
  ]
  const content = {
    cta: { label: 'Work', href: '/work' },
    shots: [{ image: '/a.webp', alt: 'A desk', caption: 'Mine' }],
    day: '2026-12-14',
    tint: '#ff6a4d',
    from: `post:${ID}`,
  }

  it("is a link's words, each picture's alt and caption, and nothing that reads the same in every language", () => {
    expect(pickLocalized(form, content)).toEqual({ cta: { label: 'Work' }, shots: [{ alt: 'A desk', caption: 'Mine' }] })
  })

  it('merges back over the source with the shared halves intact', () => {
    const ru = { cta: { label: 'Работа' }, shots: [{ alt: 'Стол', caption: '' }] }
    expect(mergeLocale(content, ru)).toEqual({ ...content, cta: { label: 'Работа', href: '/work' }, shots: [{ image: '/a.webp', alt: 'Стол', caption: 'Mine' }] })
  })
})

describe('rules read from the schema', () => {
  const schemas = {
    content: z.object({
      title: z.string().min(1).max(80),
      note: z.string().max(200),
      count: z.number().int().min(0).max(9),
      ratio: z.number().min(0.5),
      rows: z.array(z.object({ name: z.string().min(1).max(20) })).min(1).max(4),
    }),
  }
  const form: FormField[] = [
    { field: 'title', control: 'text', label: 'Title' },
    { field: 'note', control: 'textarea', label: 'Note', maxLength: 120 },
    { field: 'count', control: 'number', label: 'Count' },
    { field: 'ratio', control: 'number', label: 'Ratio' },
    { field: 'rows', control: 'repeater', label: 'Rows', fields: [{ field: 'name', control: 'text', label: 'Name' }] },
  ]

  it('fills required, length, bounds and step, and keeps what the form states itself', () => {
    const [title, note, count, ratio, rows] = withSchemaRules(form, schemas)
    expect(title).toMatchObject({ required: true, maxLength: 80 })
    expect(note).toMatchObject({ maxLength: 120 })
    expect(note!.required).toBeUndefined()
    expect(count).toMatchObject({ min: 0, max: 9, step: 1 })
    expect(ratio).toMatchObject({ min: 0.5 })
    expect(ratio!.step).toBeUndefined()
    expect(rows).toMatchObject({ min: 1, max: 4, required: true })
    expect(rows!.fields?.[0]).toMatchObject({ required: true, maxLength: 20 })
  })

  it('reads no bound from a whole number that states none', () => {
    const [plain] = withSchemaRules([{ field: 'n', control: 'number', label: 'N' }], {
      content: z.object({ n: z.number().int() }),
    })
    expect(plain).toMatchObject({ step: 1 })
    expect(plain!.min).toBeUndefined()
    expect(plain!.max).toBeUndefined()
  })

  it('reaches through a union, a preprocess and a default, as the Composer parts are built', () => {
    const composer = listBlockDefinitions().find((definition) => definition.type === 'composer')!
    const parts = composer.form.find((field) => field.field === 'parts')!
    const byName = Object.fromEntries((parts.fields ?? []).map((field) => [field.field, field]))
    expect(parts).toMatchObject({ min: 1, max: 24 })
    expect(byName.heading).toMatchObject({ required: true, maxLength: 140 })
    expect(byName.body).toMatchObject({ required: true, maxLength: 1200 })
    expect(byName.stats).toMatchObject({ min: 1, max: 4 })
    expect(byName.left?.fields?.find((field) => field.field === 'heading')).toMatchObject({ maxLength: 140 })
  })

  it('shows a field while its sibling has one of the values it waits for', () => {
    expect(conditionHolds({ field: 'kind', is: ['image', 'gallery'] }, 'image')).toBe(true)
    expect(conditionHolds({ field: 'kind', is: 'image' }, 'text')).toBe(false)
    expect(conditionHolds({ field: 'on', is: true }, true)).toBe(true)
  })
})

describe('the Composer block', () => {
  const valid = (content: unknown) => validateBlockContent('composer', content)

  it('accepts its defaults, and is placed nowhere until the owner places it', () => {
    expect(valid(BLOCK_REGISTRY.composer.defaults.content)).toMatchObject({ ok: true })
    expect(BLOCK_REGISTRY.composer.singleton).toBe(false)
  })

  it('fills the fields of a kind a part was switched to, and drops the old kind’s', () => {
    const result = valid({ parts: [{ kind: 'quote', heading: 'was a heading', quote: 'Ship it.' }] })
    expect(result).toEqual({ ok: true, data: { parts: [{ kind: 'quote', quote: 'Ship it.', cite: '', role: '' }] } })
  })

  it('nests parts one level, inside two columns only', () => {
    const inner = { kind: 'text', body: 'Left' }
    expect(valid({ parts: [{ kind: 'columns', left: [inner], right: [{ kind: 'heading', heading: 'Right' }] }] })).toMatchObject({ ok: true })
    expect(valid({ parts: [{ kind: 'columns', left: [{ kind: 'columns', left: [], right: [] }], right: [] }] })).toMatchObject({ ok: false })
  })

  it('says what is missing, at the field', () => {
    const result = valid({ parts: [{ kind: 'image', image: '/a.webp', alt: '' }, { kind: 'cards', cards: [{ ref: '', title: '' }] }] })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues.map((issue) => issue.path)).toEqual(['parts.0.alt', 'parts.1.cards.0.title'])
  })

  it('takes a card made from a reference, before and after publish resolves it', () => {
    const card = { ref: `post:${ID}`, title: '', text: '', image: '', link: { label: '', href: '' } }
    expect(valid({ parts: [{ kind: 'cards', cards: [card] }] })).toMatchObject({ ok: true })
    const resolved = { ...card, ref: { ref: card.ref, kind: 'post', title: 'A post', text: 'Its line', href: '/writing/a', image: '' } }
    expect(valid({ parts: [{ kind: 'cards', cards: [resolved] }] })).toMatchObject({ ok: true })
  })

  it('keeps a translation to the words: the kinds, files and addresses stay on the source', () => {
    const source = {
      parts: [
        { kind: 'heading', heading: 'Hello', size: 'large' },
        { kind: 'buttons', buttons: [{ link: { label: 'Write', href: '/contact' }, style: 'primary' }] },
        { kind: 'image', image: '/a.webp', alt: 'A desk', caption: '', ratio: 'wide' },
      ],
    }
    expect(pickLocalized(BLOCK_REGISTRY.composer.form, source)).toEqual({
      parts: [{ heading: 'Hello' }, { buttons: [{ link: { label: 'Write' } }] }, { alt: 'A desk', caption: '' }],
    })
  })

  it('leaves out what a part held before its kind changed', () => {
    const source = { parts: [{ kind: 'heading', heading: 'Hello', size: 'large', body: 'Left from a text part' }] }
    expect(pickLocalized(BLOCK_REGISTRY.composer.form, source)).toEqual({ parts: [{ heading: 'Hello' }] })
  })
})

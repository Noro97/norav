import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import { getBlockDefinition, validateBlockContent } from '../blocks'
import { pickLocalized } from '../define-block'
import { DIAGRAM_IDS } from '../diagrams'
import { mergeLocale } from '../locales'

const definition = getBlockDefinition('case_study')!
const figure = { image: 'media:x', alt: 'What it shows' }

/** The figures as validation returns them, or none when it refuses. */
const figuresOf = (content: unknown): Record<string, unknown>[] => {
  const result = validateBlockContent('case_study', content)
  return result.ok ? (result.data as { figures: Record<string, unknown>[] }).figures : []
}

describe('the case_study block', () => {
  it('can be placed more than once, once per study', () => {
    expect(definition.singleton).toBe(false)
  })

  it('accepts its own empty defaults, so a study can start blank', () => {
    expect(validateBlockContent('case_study', definition.defaults.content).ok).toBe(true)
    expect(validateBlockContent('case_study', {}).ok).toBe(true)
  })

  it('fills what is missing, so the site can read every part', () => {
    const result = validateBlockContent('case_study', { title: 'Nova Prism' })
    expect(result.ok && result.data).toEqual({ ...(definition.defaults.content as object), title: 'Nova Prism' })
  })

  it('says what the work is in a line of its own, which each language writes', () => {
    const format = 'My own mini-startup with friends, in my spare time'
    const result = validateBlockContent('case_study', { format })
    expect(result.ok && result.data).toMatchObject({ format })
    expect(validateBlockContent('case_study', { format: 'x'.repeat(121) }).ok).toBe(false)
    expect(mergeLocale({ format }, { format: 'Мини-стартап' })).toEqual({ format: 'Мини-стартап' })
  })

  it('needs an image and alt text on every figure, and keeps no video (owner, 2026-12-18)', () => {
    expect(validateBlockContent('case_study', { figures: [figure] }).ok).toBe(true)
    const old = validateBlockContent('case_study', { figures: [{ ...figure, video: 'media:y', autoplay: true }] })
    expect(old.ok && (old.data as { figures: object[] }).figures[0]).not.toHaveProperty('video')
    expect(validateBlockContent('case_study', { figures: [{ alt: 'No picture' }] }).ok).toBe(false)
    expect(validateBlockContent('case_study', { figures: [{ image: 'media:x', alt: '' }] }).ok).toBe(false)
  })

  it('takes five desktop and phone pairs, and the form stops where the schema does', () => {
    const figures = (count: number) => ({ figures: Array.from({ length: count }, () => figure) })
    expect(validateBlockContent('case_study', figures(10)).ok).toBe(true)
    expect(validateBlockContent('case_study', figures(11)).ok).toBe(false)
    expect(definition.form.find((field) => field.field === 'figures')!.max).toBe(10)
  })

  it('keeps a figure\'s pixel size, so the site can hold its real frame before the file arrives', () => {
    expect(figuresOf({ figures: [{ ...figure, width: 1600, height: 1000 }] })).toEqual([
      expect.objectContaining({ width: 1600, height: 1000 }),
    ])
  })

  it('adds no size to a figure that has none, so what publish writes today does not change', () => {
    const [stored] = figuresOf({ figures: [figure] })
    expect(stored).toBeDefined()
    expect(stored).not.toHaveProperty('width')
    expect(stored).not.toHaveProperty('height')
  })

  it('refuses a size that no file has', () => {
    for (const size of [{ width: 0, height: 900 }, { width: 1600, height: -1 }, { width: 1600.5, height: 900 }]) {
      expect(validateBlockContent('case_study', { figures: [{ ...figure, ...size }] }).ok).toBe(false)
    }
  })

  it('refuses a decision with only half of it written', () => {
    expect(validateBlockContent('case_study', { decisions: [{ title: 'A heading', body: '' }] }).ok).toBe(false)
  })

  it('has a form input for every field the page draws, which leaves out the eyebrow', () => {
    const inForm = definition.form.map((field) => field.field)
    expect([...inForm, 'sectionLabel'].sort()).toEqual(Object.keys((definition.content as z.ZodObject).shape).sort())
  })

  it('parses a row with no diagram, as every row published before the field is', () => {
    const result = validateBlockContent('case_study', {})
    expect(result.ok && result.data).not.toHaveProperty('diagram')
    expect(result.ok && result.data).toHaveProperty('diagramCaption', '')
  })

  it('keeps a caption written only in Russian, because English always has the key', () => {
    const english = validateBlockContent('case_study', { diagram: 'publish-pipeline' })
    const merged = mergeLocale(english.ok && english.data, { diagramCaption: 'Как публикация попадает на страницу' })
    expect(merged).toMatchObject({ diagram: 'publish-pipeline', diagramCaption: 'Как публикация попадает на страницу' })
  })

  it('takes a diagram the kit draws, with its caption', () => {
    const result = validateBlockContent('case_study', { diagram: 'publish-pipeline', diagramCaption: 'How a publish reaches the page' })
    expect(result.ok && result.data).toMatchObject({ diagram: 'publish-pipeline', diagramCaption: 'How a publish reaches the page' })
  })

  it("reads the form's empty choice as no diagram", () => {
    const result = validateBlockContent('case_study', { diagram: '' })
    expect(result.ok).toBe(true)
    expect(result.ok && (result.data as { diagram?: string }).diagram).toBeUndefined()
  })

  it("refuses a diagram the kit doesn't draw", () => {
    expect(validateBlockContent('case_study', { diagram: 'nothing-drawn' }).ok).toBe(false)
  })

  it('offers every diagram the kit draws in its form, and none', () => {
    const select = definition.form.find((field) => field.field === 'diagram')!
    expect(select.control).toBe('select')
    expect(select.options!.map((option) => option.value)).toEqual(['', ...DIAGRAM_IDS])
  })

  it('picks the diagram once for every language, and translates its caption', () => {
    const translated = pickLocalized(definition.form, { diagram: 'publish-pipeline', diagramCaption: 'A caption' })
    expect(translated).toEqual({ diagramCaption: 'A caption' })
  })
})

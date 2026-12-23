import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import { BLOCK_REGISTRY, validateBlockContent } from '../blocks'
import { COLLECTION_REGISTRY } from '../collections'
import type { FormField } from '../define-block'
import { formPaths, schemaLeafPaths, schemasAt } from '../form-rules'

/**
 * The form and the schema describe the same document. A form path the schema
 * doesn't have is a field whose value is thrown away on save; a schema path the
 * form doesn't have is a value nobody can edit. Either is a bug, so every block
 * and collection is held to both directions, except the paths a definition
 * lists as `unedited` (content, data or settings), each with its reason.
 */
function mismatches(form: FormField[], schemas: Record<string, z.ZodType>, unedited: Record<string, string> = {}): string[] {
  const paths = formPaths(form)
  const problems: string[] = []
  for (const { path, source } of paths) {
    const root = schemas[source]
    if (!root) problems.push(`the form edits ${source}:${path}, and there is no ${source} schema`)
    else if (schemasAt(root, path).length === 0) problems.push(`the form edits ${source}:${path}, which the schema does not have`)
  }
  for (const [source, root] of Object.entries(schemas)) {
    for (const leaf of schemaLeafPaths(root)) {
      // An unedited list leaves everything under it unedited too.
      if (leaf === '' || Object.keys(unedited).some((path) => leaf === path || leaf.startsWith(`${path}.`))) continue
      const covered = paths.some(
        (each) => each.source === source && (each.path === leaf || (each.subtree && leaf.startsWith(`${each.path}.`))),
      )
      if (!covered) problems.push(`the schema stores ${source}:${leaf}, which no field edits`)
    }
  }
  return problems
}

describe('every form matches its schema, both ways', () => {
  for (const [type, definition] of Object.entries(BLOCK_REGISTRY)) {
    it(`block ${type}`, () => {
      const unedited = 'unedited' in definition ? (definition.unedited as Record<string, string>) : undefined
      expect(mismatches(definition.form, { content: definition.content, settings: definition.settings }, unedited)).toEqual([])
      for (const reason of Object.values(unedited ?? {})) expect(reason.length).toBeGreaterThan(10)
    })
  }
  for (const [key, definition] of Object.entries(COLLECTION_REGISTRY)) {
    it(`collection ${key}`, () => {
      const unedited = 'unedited' in definition ? definition.unedited : undefined
      expect(mismatches(definition.form, { content: definition.content, data: definition.data }, unedited)).toEqual([])
      for (const reason of Object.values(unedited ?? {})) expect(reason.length).toBeGreaterThan(10)
    })
  }

  it('catches a field the schema does not have, and a value no field edits', () => {
    const { content, settings } = BLOCK_REGISTRY.cta_banner
    const form: FormField[] = [
      ...BLOCK_REGISTRY.cta_banner.form.filter((field) => field.field !== 'body'),
      { field: 'subtitle', control: 'text', label: 'Subtitle' },
    ]
    expect(mismatches(form, { content, settings })).toEqual([
      'the form edits content:subtitle, which the schema does not have',
      'the schema stores content:body, which no field edits',
    ])
  })
})

describe('a field nothing draws', () => {
  /** What the site has stopped drawing. The rows keep it, and the form doesn't offer it. */
  const RETIRED: Record<string, string[]> = {
    about: ['sectionLabel'],
    case_study: ['sectionLabel'],
    experience: ['sectionLabel', 'showImages'],
    kit_faq: ['headNumber', 'headLabel', 'accent'],
    kit_writing: ['headGlyph', 'headLabel', 'posts', 'accent'],
    lab_exhibit: ['backLabel', 'fullscreenLabel', 'exitLabel'],
    lab_teaser: ['sectionLabel'],
    proof: ['sectionLabel'],
    site_footer: ['terminalCloseLabel'],
    stack: ['sectionLabel'],
    terminal_footer: ['sectionLabel', 'hire.burst'],
    testimonials: ['sectionLabel'],
    work_index: ['sectionLabel'],
  }

  for (const [type, fields] of Object.entries(RETIRED)) {
    it(`is not in the form of ${type}`, () => {
      const paths = formPaths(BLOCK_REGISTRY[type as keyof typeof BLOCK_REGISTRY].form).map(({ path }) => path)
      expect(fields.filter((field) => paths.some((path) => path === field || path.startsWith(`${field}.`)))).toEqual([])
    })
  }

  it('is not in the form of a role, which no list draws with a picture', () => {
    expect(formPaths(COLLECTION_REGISTRY.experience.form).map(({ path }) => path)).not.toContain('image')
  })

  it('stays in the form of the Lab index, the one section that draws its eyebrow', () => {
    expect(formPaths(BLOCK_REGISTRY.lab_index.form).map(({ path }) => path)).toContain('sectionLabel')
  })
})

describe('what is published now still validates', () => {
  // Version 47, as the site bakes it. Its content is what publish parsed, so
  // a schema change that rejects it would also refuse a restore of it.
  for (const locale of ['en', 'ru']) {
    it(`every block of the baked ${locale} snapshot`, () => {
      const file = join(__dirname, '../../../../src/content', `snapshot.${locale}.json`)
      const snapshot = JSON.parse(readFileSync(file, 'utf8')) as {
        version: number
        pages: { slug: string; blocks: { type: string; content: unknown }[] }[]
      }
      expect(snapshot.version).toBeGreaterThanOrEqual(47)
      const refused = snapshot.pages.flatMap((page) =>
        page.blocks.flatMap((block) => {
          const result = validateBlockContent(block.type, block.content)
          return result.ok ? [] : [`${page.slug} ${block.type}: ${JSON.stringify(result.issues)}`]
        }),
      )
      expect(refused).toEqual([])
    })
  }
})

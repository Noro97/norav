import { getBlockDefinition, SOURCE_LOCALE } from '@norav/content-schema'
import type { Queries } from './db'
import { positionAt } from './positions'

/**
 * What a new page can start from. A template is a list of sections in order,
 * and nothing else: each section starts as "Add section" makes it, from its
 * block's defaults, so a template carries no copy of its own. The page is a
 * draft until the owner has written it.
 */
export const PAGE_TEMPLATES = [
  { key: 'blank', label: 'Blank', sections: [] },
  { key: 'case_study', label: 'Case study', sections: ['case_study', 'process', 'cta_banner'] },
  { key: 'landing', label: 'Landing', sections: ['composer', 'bento_grid', 'cta_banner'] },
] as const satisfies readonly { key: string; label: string; sections: readonly string[] }[]

export type PageTemplateKey = (typeof PAGE_TEMPLATES)[number]['key']
export const PAGE_TEMPLATE_KEYS = PAGE_TEMPLATES.map((template) => template.key) as [PageTemplateKey, ...PageTemplateKey[]]

export function templateOf(key: PageTemplateKey) {
  return PAGE_TEMPLATES.find((template) => template.key === key) ?? PAGE_TEMPLATES[0]
}

/** Places a template's sections on an empty page, each from its block's defaults, in the source language. */
export async function placeTemplate(tx: Queries, pageId: string, key: PageTemplateKey): Promise<number> {
  const sections = templateOf(key).sections
  for (const [index, type] of sections.entries()) {
    const definition = getBlockDefinition(type)
    if (!definition) throw new Error(`The ${key} template names "${type}", which the registry doesn't have.`)
    const block = await tx.queryOne<{ id: string }>(
      `insert into blocks (page_id, type, position, settings) values ($1, $2, $3, $4) returning id`,
      [pageId, type, positionAt(index), JSON.stringify(definition.defaults.settings)],
    )
    if (!block) throw new Error('The block insert returned no row.')
    await tx.query(
      `insert into block_translations (block_id, locale, content, status) values ($1, $2, $3, 'draft')`,
      [block.id, SOURCE_LOCALE, JSON.stringify(definition.defaults.content)],
    )
  }
  return sections.length
}

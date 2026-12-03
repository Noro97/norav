import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getBlockDefinition } from '@norav/content-schema'
import { describe, expect, it } from 'vitest'
import { BLOCK_ORDER, buildBlocks, prepareImport, type NamespaceReader } from '../import-content'

/** The frozen namespaces `npm run import` reads. vitest runs from `cms/`. */
const LEGACY = join(process.cwd(), 'scripts', 'legacy-i18n')

const read: NamespaceReader = (locale, name) =>
  JSON.parse(readFileSync(join(LEGACY, locale, `${name}.json`), 'utf8'))

describe('the content import', () => {
  it('places only block types the registry knows', () => {
    const unknown = BLOCK_ORDER.map((block) => block.type).filter((type) => !getBlockDefinition(type))

    expect(unknown).toEqual([])
  })

  it('builds content only for blocks it places', () => {
    const placed = new Set(BLOCK_ORDER.map((block) => block.type))

    for (const locale of ['en', 'ru'] as const) {
      const unplaced = Object.keys(buildBlocks(read, locale)).filter((type) => !placed.has(type))
      expect(unplaced).toEqual([])
    }
  })

  it('finds nothing to refuse in the frozen namespaces', () => {
    expect(prepareImport(read).problems).toEqual([])
  })

  it('prepares every placed block, in order, and every experience entry', () => {
    const { blocks, entries } = prepareImport(read)

    expect(blocks.map((block) => block.type)).toEqual(BLOCK_ORDER.map((block) => block.type))
    expect(blocks.map((block) => block.position)).toEqual(BLOCK_ORDER.map((_, index) => (index + 1) * 1000))
    expect(entries).toHaveLength(6)
  })

  it('leaves the hero to the seed and gives every other block both languages', () => {
    const { blocks } = prepareImport(read)

    expect(blocks.find((block) => block.type === 'hero')?.content).toBeNull()
    for (const block of blocks.filter((b) => b.type !== 'hero')) {
      expect(block.content, block.type).toEqual({ en: expect.any(Object), ru: expect.any(Object) })
    }
  })

  it('refuses a type the registry no longer has, before anything is written', () => {
    const { blocks, problems } = prepareImport(read, [{ type: 'tech_marquee', anchor: null }])

    expect(blocks).toEqual([])
    expect(problems).toEqual(['tech_marquee: no registry entry'])
  })
})

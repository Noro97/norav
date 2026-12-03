/**
 * Moves the content the site shipped before the CMS out of the code and into it.
 *
 *   npm run import              # the embedded database
 *   npm run import:production   # the live one, deliberately
 *
 * `src/lib/import-content.ts` builds every block and entry and checks it against
 * the registry first. If anything is refused, nothing is written.
 *
 * Idempotent: rerunning updates the same rows, so it can be replayed after a
 * schema change.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { assertExclusiveLocalDb, assertIntendedDatabase, closeDb, query, queryOne } from '../src/lib/db'
import { prepareImport, type NamespaceReader, type PreparedBlock } from '../src/lib/import-content'

/**
 * Frozen copies of the i18n namespaces this migration reads.
 *
 * They live here rather than in the site because the site retires each
 * namespace as its section moves to the CMS — the inputs to a migration have to
 * outlive the thing they were migrated out of, or a fresh database (a new Neon
 * project, say) could never be seeded again.
 */
const LEGACY = join(import.meta.dirname, 'legacy-i18n')

const namespace: NamespaceReader = (locale, name) =>
  JSON.parse(readFileSync(join(LEGACY, locale, `${name}.json`), 'utf8'))

assertIntendedDatabase('import')
await assertExclusiveLocalDb()

const prepared = prepareImport(namespace)
if (prepared.problems.length > 0) {
  console.error('Refused to import, and wrote nothing:')
  for (const problem of prepared.problems) console.error(`  ${problem}`)
  await closeDb()
  process.exit(1)
}

/**
 * Creates the block if it is missing and puts it where the page order says it
 * belongs. Rerunning the import therefore restores the canonical arrangement
 * without touching any copy.
 */
async function ensurePlacement(pageId: string, block: PreparedBlock): Promise<{ id: string; existed: boolean }> {
  const existing = await queryOne<{ id: string }>(
    `select id from blocks where page_id = $1 and type = $2 and deleted_at is null`,
    [pageId, block.type],
  )

  const id =
    existing?.id ??
    (
      await queryOne<{ id: string }>(
        `insert into blocks (page_id, type, position, anchor_id, settings)
         values ($1, $2, $3, $4, $5) returning id`,
        [pageId, block.type, block.position, block.anchor, JSON.stringify(block.settings)],
      )
    )?.id

  if (!id) throw new Error(`Could not create block "${block.type}"`)

  await query(`update blocks set position = $2, anchor_id = $3 where id = $1`, [id, block.position, block.anchor])
  return { id, existed: Boolean(existing) }
}

const page = await queryOne<{ id: string }>(`select id from pages where slug = 'home'`)
if (!page) throw new Error('Run `npm run seed` first — the home page does not exist.')

for (const block of prepared.blocks) {
  const { id, existed } = await ensurePlacement(page.id, block)

  if (!block.content) {
    console.log(`  block  ${block.type} (placement only)`)
    continue
  }

  for (const [locale, content] of [
    ['en', block.content.en],
    ['ru', block.content.ru],
  ] as const) {
    await query(
      `insert into block_translations (block_id, locale, content, status)
       values ($1, $2, $3, 'ready')
       on conflict (block_id, locale) do update set content = excluded.content, status = 'ready'`,
      [id, locale, JSON.stringify(content)],
    )
  }

  console.log(`  block  ${block.type}${existed ? ' (updated)' : ''}`)
}

for (const entry of prepared.entries) {
  const existing = await queryOne<{ id: string }>(
    `select id from entries where collection = 'experience' and slug = $1 and deleted_at is null`,
    [entry.slug],
  )

  const entryId =
    existing?.id ??
    (
      await queryOne<{ id: string }>(
        `insert into entries (collection, slug, position, data)
         values ('experience', $1, $2, $3) returning id`,
        [entry.slug, entry.position, JSON.stringify(entry.data)],
      )
    )?.id

  if (!entryId) throw new Error(`Could not create entry "${entry.slug}"`)
  if (existing) {
    await query(`update entries set data = $2 where id = $1`, [entryId, JSON.stringify(entry.data)])
  }

  for (const [locale, content] of [
    ['en', entry.content.en],
    ['ru', entry.content.ru],
  ] as const) {
    await query(
      `insert into entry_translations (entry_id, locale, data, status)
       values ($1, $2, $3, 'ready')
       on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready'`,
      [entryId, locale, JSON.stringify(content)],
    )
  }

  console.log(`  entry  experience/${entry.slug}${existing ? ' (updated)' : ''}`)
}

console.log('\nImport complete.')
await closeDb()

import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { validateBlockContent, validateBlockSettings, validateEntryContent, validateEntryData } from '@norav/content-schema'

/**
 * What migrations 0036 and 0065 write passes the schemas the CMS saves and publishes with.
 *
 * Collection rows aren't validated at publish, only when the admin saves them, so
 * a row the migration wrote wrong would publish and then fail the first time
 * someone edited it. The teaser would be refused at release, after the merge.
 */
const ROOT = resolve(__dirname, '../../..')
const SQL = readFileSync(join(ROOT, 'db/migrations/0036_the_lab_on_the_home_page.sql'), 'utf8')

/** The owner removed these for good (0086), and their posters with them. */
const GONE = new Set(['globe', 'axiom', 'avatar', 'organic-pattern', 'black-hole', 'cyber-city'])

const rows = [...SQL.matchAll(/\('lab', '([^']+)', +\d+, true, '(\{[^']*\})'::jsonb\)/g)].map(([, slug, data]) => ({
  slug: slug!,
  data: JSON.parse(data!) as Record<string, string>,
}))
const copy = [...SQL.matchAll(/\('([^']+)', +'(\{"title".*\})'\)/g)].map(([, slug, json]) => ({
  slug: slug!,
  content: JSON.parse(json!.replace(/''/g, "'")) as unknown,
}))
const teaserContent = JSON.parse(/\$json\$([\s\S]*?)\$json\$::jsonb/.exec(SQL)![1]!) as unknown
const teaserSettings = JSON.parse(/'(\{"count":[^']*\})'::jsonb/.exec(SQL)![1]!) as unknown

describe('the Lab in migration 0036', () => {
  it('writes a title and a line for every row it adds', () => {
    expect(rows.length).toBe(9)
    expect(copy.map((row) => row.slug)).toEqual(rows.map((row) => row.slug))
  })

  it.each(rows)('$slug passes the lab collection', ({ slug, data }) => {
    expect(validateEntryData('lab', data)).toMatchObject({ ok: true })
    expect(existsSync(join(ROOT, 'public', data.poster!))).toBe(!GONE.has(slug))
  })

  it.each(copy)('$slug has copy that passes the lab collection', ({ content }) => {
    expect(validateEntryContent('lab', content)).toMatchObject({ ok: true })
  })

  it('writes a teaser that passes the lab_teaser block', () => {
    expect(validateBlockContent('lab_teaser', teaserContent)).toMatchObject({ ok: true })
    expect(validateBlockSettings('lab_teaser', teaserSettings)).toMatchObject({ ok: true })
  })
})

describe('the Lab cards in migration 0065', () => {
  const sql = readFileSync(join(ROOT, 'db/migrations/0065_the_lab_cards_match_the_lab_catalog.sql'), 'utf8')
  const cards = [...sql.matchAll(/\('([a-z0-9-]+)',\s*(?:\$was\$[\s\S]*?\$was\$,\s*\$was\$[\s\S]*?\$was\$,\s*)?\$title\$([\s\S]*?)\$title\$,\s*\$line\$([\s\S]*?)\$line\$\)/g)].map(
    ([, slug, title, line]) => ({ slug: slug!, content: { title, line } }),
  )
  const added = [...sql.matchAll(/\('([a-z0-9-]+)', +\d+, '(\{[^']*\})'\)/g)].map(([, slug, data]) => ({
    slug: slug!,
    data: JSON.parse(data!) as Record<string, string>,
  }))

  it('writes five changed cards and two new ones', () => {
    expect(cards.slice(0, 5).map((card) => card.slug)).toEqual(['thermal', 'globe', 'camera', 'avatar', 'legal'])
    expect(added.map((row) => row.slug)).toEqual(cards.slice(5).map((card) => card.slug))
    expect(added).toHaveLength(2)
  })

  it.each(cards)('$slug has copy the CMS can save', ({ content }) => {
    expect(validateEntryContent('lab', content)).toMatchObject({ ok: true })
  })

  it.each(added)('$slug leads into the Lab, with a poster in the public folder', ({ slug, data }) => {
    expect(validateEntryData('lab', data)).toMatchObject({ ok: true })
    expect(data.href).toBe(`/lab/#${slug}`)
    expect(existsSync(join(ROOT, 'public', data.poster!))).toBe(true)
  })
})

describe('the Lab pages in migration 0067', () => {
  const sql = readFileSync(join(ROOT, 'db/migrations/0067_the_lab_pages_are_pages_of_the_site.sql'), 'utf8')
  const json = [...sql.matchAll(/\$json\$([\s\S]*?)\$json\$::jsonb/g)].map(([, body]) => JSON.parse(body!) as Record<string, unknown>)
  const [listing, index] = json
  const exhibit = JSON.parse(/'(\{"backLabel"[^']*\})'::jsonb/.exec(sql)![1]!) as unknown

  it('writes an index the lab_index block accepts, under the teaser’s approved heading', () => {
    expect(validateBlockContent('lab_index', index)).toMatchObject({ ok: true })
    expect(validateBlockSettings('lab_index', {})).toMatchObject({ ok: true })
    expect(index).toMatchObject({ title: 'Experiments I build to learn.' })
    expect(listing).toMatchObject({ en: { title: 'Lab — Norayr Avetisyan' } })
  })

  it('writes exhibit pages the lab_exhibit block accepts', () => {
    expect(validateBlockContent('lab_exhibit', exhibit)).toMatchObject({ ok: true })
    expect(validateBlockSettings('lab_exhibit', { exhibit: 'tactile-glitch' })).toMatchObject({ ok: true })
  })

  it('files every visible exhibit under a group the collection accepts', () => {
    const grouped = [...sql.matchAll(/\('([a-z0-9-]+)', '(projects|webgl|games)'\)/g)].map(([, slug, group]) => ({ slug: slug!, group: group! }))
    expect(grouped.map((row) => row.slug).sort()).toEqual(
      ['2048', 'avatar', 'axiom', 'bomber', 'camera', 'globe', 'legal', 'qr-tree', 'tactile-glitch', 'thermal'].sort(),
    )
    // 0069 trashed tactile-glitch, the one row 0067 filed under WebGL, and dropped the group.
    for (const { slug, group } of grouped.filter((row) => row.group !== 'webgl')) {
      expect(validateEntryData('lab', { href: `/lab/${slug}`, poster: `/assets/lab/${slug}-v1.webp`, group })).toMatchObject({ ok: true })
    }
    expect(grouped.filter((row) => row.group === 'webgl').map((row) => row.slug)).toEqual(['tactile-glitch'])
  })

  it('points every rebuilt exhibit at a poster this site ships, and keeps the old one for version 51', () => {
    const list = /rebuilt\(slug\) as \(\s*values ([^)]*(?:\)[^)]*)*?)\s*\)\s*update/.exec(sql)?.[1] ?? ''
    const rebuilt = [...list.matchAll(/\('([a-z0-9-]+)'\)/g)].map(([, slug]) => slug!)
    expect(rebuilt.sort()).toEqual(['2048', 'avatar', 'axiom', 'bomber', 'camera', 'globe', 'legal', 'tactile-glitch', 'thermal'])
    for (const slug of rebuilt) {
      expect(existsSync(join(ROOT, `public/assets/lab/${slug}-v2.webp`)), slug).toBe(!GONE.has(slug))
      expect(existsSync(join(ROOT, `public/assets/lab/${slug}-v1.webp`)), slug).toBe(!GONE.has(slug))
      expect(validateEntryData('lab', { href: `/lab/${slug}`, poster: `/assets/lab/${slug}-v2.webp` })).toMatchObject({ ok: true })
    }
  })
})

describe('the Lab on the home page in migration 0088', () => {
  const sql = readFileSync(join(ROOT, 'db/migrations/0088_the_lab_takes_the_place_of_the_four_demos.sql'), 'utf8')
  const [en, ru] = [...sql.matchAll(/\$json\$([\s\S]*?)\$json\$::jsonb/g)].map(([, json]) => JSON.parse(json!) as Record<string, string>)

  it.each([['English', en], ['Russian', ru]])('has %s copy and settings the CMS can publish', (_, content) => {
    expect(validateBlockContent('lab_carousel', content)).toMatchObject({ ok: true })
    expect(validateBlockSettings('lab_carousel', { linkHref: '/lab/' })).toMatchObject({ ok: true })
  })
})

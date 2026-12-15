import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Nothing from "Do not use" in docs/plan/facts.md comes back.
 *
 * Validation checks shape, not truth, and these have come back before: the pending
 * migrations rewrote every one of them on a copy of production, and publish passed
 * it. This covers the files a session can edit. What's in the database is the
 * runbook's job.
 *
 * Left out on purpose: `docs/`, which lists the claims in order to ban them, and
 * migrations through 0031, which can't be edited once shipped. On production, what
 * they wrote was undone on 2026-11-07, before version 27 was published.
 */
const ROOT = resolve(__dirname, '../../..')
const THIS_FILE = 'src/content/__tests__/banned-claims.test.ts'

/** One entry per row of the table, under the claim's exact words there. */
const BANNED: Record<string, RegExp[]> = {
  '98.4% verification confidence': [/98\.4/, /984 *\/ *10/],
  '92% test coverage, 27 migrations (Proof App)': [/92% *(test )?coverage/i, /\b27 migrations/i],
  '"In production" or "Shipped" for Proof App': [
    /\bproof\b[^\n]{0,80}\b(in production|shipped)\b/i,
    /\b(in production|shipped)\b[^\n]{0,80}\bproof\b/i,
  ],
  'TON payments, Web3 (TON), blockchain-integrated unlocks': [/\bTON payments/i, /\bweb3\b/i, /\bblockchain\b/i, /блокчейн/i],
  'Feb 2026 – Present for Proof App': [/Feb 2026\s*[–—-]\s*Present/i],
  // The title, not the word: Yerkir's CRM is for the agency's staff.
  'Staff, in any title or target': [
    /\bstaff(?:\+|[- ](?:level|engineer|software|frontend|backend|fullstack|full-stack|developer|designer|architect|platform|product|data|ml|ui|ux|sre|devops|role|title|position)s?\b)/i,
    /\b(?:senior|principal|lead)\s*(?:\/|or|and|,)\s*staff\b/i,
    /\btarget(?:s|ing)?\s+staff\b/i,
  ],
  'Frontend-focused fullstack engineer, Senior Frontend Engineer / UI Architect': [
    /frontend[- ]focused/i,
    /Senior Frontend Engineer \/ UI Architect/i,
  ],
  BlazeIT: [/blazeit/i],
  'Production-ready n8n, Make, Zapier, LangChain, "Vibe Coding"': [
    /\bn8n\b/i,
    /production-ready[^\n]{0,40}\bmake\b/i,
    /\bzapier\b/i,
    /\blangchain\b/i,
    /\bvibe coding\b/i,
  ],
  '6+ years, 7+ years, six companies': [/\b[67]\+ years/i, /seven-plus/i, /\bsix companies/i],
  '42 KB bundle, sub-millisecond': [/\b42 ?KB\b/i, /sub-millisecond/i],
}

/**
 * Migrations that name the Lab's web3 exhibit, let off that one pattern and no
 * other. 0065 published its card in version 50, and has run on production, so it
 * can't be edited. 0066 names the row to hide it, and 0069 to move it to the Trash;
 * version 51's snapshot and every one since have no Web3 in them. The snapshots and everything else are still checked.
 */
const NAMES_THE_HIDDEN_CARD: Record<string, string> = {
  'db/migrations/0065_the_lab_cards_match_the_lab_catalog.sql': /\bweb3\b/i.source,
  'db/migrations/0066_the_web3_card_is_hidden.sql': /\bweb3\b/i.source,
  'db/migrations/0069_the_lab_has_no_webgl_group.sql': /\bweb3\b/i.source,
}

const TEXT = /\.(ts|tsx|js|jsx|mjs|mts|json|css|html|md|sql|svg)$/

function filesUnder(path: string): string[] {
  const full = join(ROOT, path)
  if (statSync(full).isFile()) return [path]
  return readdirSync(full, { recursive: true, encoding: 'utf8' })
    .map((name) => join(path, name))
    .filter((name) => TEXT.test(name) && statSync(join(ROOT, name)).isFile())
}

const scanned = () => [
  'index.html',
  ...filesUnder('src'),
  ...filesUnder('packages/content-schema/src'),
  'cms/scripts/seed.mts',
  'cms/scripts/import-content.mts',
  'cms/src/lib/import-content.ts',
  ...filesUnder('cms/scripts/legacy-i18n'),
  ...readdirSync(join(ROOT, 'db/migrations'))
    .filter((name) => name.slice(0, 4) > '0031')
    .map((name) => `db/migrations/${name}`),
]

describe('claims from "Do not use" in docs/plan/facts.md', () => {
  it('has a pattern for every row of the table', () => {
    const table = readFileSync(join(ROOT, 'docs/plan/facts.md'), 'utf8').split('## Do not use')[1]!.split('\n## ')[0]!
    const claims = table
      .split('\n')
      .filter((row) => row.startsWith('| ') && !row.startsWith('| Claim') && !row.startsWith('| ---'))
      .map((row) => row.split('|')[1]!.trim())
    expect(claims.sort()).toEqual(Object.keys(BANNED).sort())
  })

  it('appear in none of the source, the shell or the seed data', () => {
    const hits: string[] = []
    for (const file of scanned()) {
      if (file === THIS_FILE) continue
      const text = readFileSync(join(ROOT, file), 'utf8')
      for (const [claim, patterns] of Object.entries(BANNED)) {
        for (const pattern of patterns) {
          if (NAMES_THE_HIDDEN_CARD[file] === pattern.source) continue
          if (pattern.test(text)) hits.push(`${relative('.', file)}: ${claim}`)
        }
      }
    }
    expect(hits).toEqual([])
  })

})

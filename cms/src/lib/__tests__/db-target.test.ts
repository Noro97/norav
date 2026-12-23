import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assertEmbeddedDatabase, assertIntendedDatabase } from '../db'

const argv = process.argv
const pointedAt = (databaseUrl: string, ...flags: string[]) => {
  vi.stubEnv('DATABASE_URL', databaseUrl)
  process.argv = ['node', 'script.mts', ...flags]
}

beforeEach(() => pointedAt(''))
afterEach(() => {
  vi.unstubAllEnvs()
  process.argv = argv
})

describe('assertEmbeddedDatabase', () => {
  it('lets a script run on the embedded database', () => {
    expect(() => assertEmbeddedDatabase('seed')).not.toThrow()
  })

  it('refuses Postgres with the flag and without it, since the script would write over the drafts', () => {
    pointedAt('postgres://live')
    expect(() => assertEmbeddedDatabase('seed')).toThrow(/embedded database only/)
    pointedAt('postgres://live', '--production')
    expect(() => assertEmbeddedDatabase('seed')).toThrow(/embedded database only/)
    pointedAt('', '--production')
    expect(() => assertEmbeddedDatabase('seed')).toThrow(/embedded database only/)
  })
})

describe('assertIntendedDatabase', () => {
  it('takes Postgres only when it was asked for, and says whether it was', () => {
    expect(assertIntendedDatabase('release')).toBe(false)
    pointedAt('postgres://live', '--production')
    expect(assertIntendedDatabase('release')).toBe(true)
    pointedAt('postgres://live')
    expect(() => assertIntendedDatabase('release')).toThrow(/release:production/)
  })
})

describe('the scripts that write the first content', () => {
  const root = process.cwd()
  const { scripts } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> }

  it.each(['seed', 'import'])('%s has no production twin, and guards itself', (name) => {
    expect(scripts[`${name}:production`]).toBeUndefined()
    const file = /scripts\/\S+\.mts/.exec(scripts[name]!)![0]
    expect(readFileSync(join(root, file), 'utf8')).toContain(`assertEmbeddedDatabase('${name}')`)
  })
})

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contentVersion } from '../../../scripts/content-version.mjs'

const snapshot = (locale: string) =>
  JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', `snapshot.${locale}.json`), 'utf8'))

describe('content-version.json', () => {
  it('names the version and checksum the build bakes', () => {
    const baked = snapshot('en')
    expect(contentVersion(baked)).toEqual({
      version: baked.version,
      checksum: baked.checksum,
      publishedAt: baked.publishedAt,
    })
    expect(baked.version).toBeGreaterThan(0)
    expect(baked.checksum).toMatch(/^[0-9a-f]{64}$/)
  })

  it('is the same for every language, so reading English is enough', () => {
    expect(contentVersion(snapshot('ru'))).toEqual(contentVersion(snapshot('en')))
  })

  it('says null for what a snapshot lacks, rather than inventing it', () => {
    expect(contentVersion({})).toEqual({ version: null, checksum: null, publishedAt: null })
  })
})

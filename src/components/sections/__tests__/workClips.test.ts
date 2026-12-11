import { statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { clipFor, WORK_CLIPS } from '../workClips'

/** The S18 brief's ceiling for one file of a row's clip. */
const MAX_BYTES = 400_000
const PUBLIC = join(__dirname, '../../../../public')

describe('workClips', () => {
  it('gives each live demo a clip and a poster', () => {
    for (const page of ['demos/nexusroute', 'demos/omnigrid', 'demos/filtergraph', 'demos/merchforge']) {
      expect(clipFor(page), page).toBeDefined()
    }
  })

  it('names only files the site serves, each within the brief', () => {
    for (const clip of Object.values(WORK_CLIPS)) {
      for (const src of [clip.webm, clip.mp4, clip.poster]) {
        expect(src).toMatch(/^\/assets\/work\/[a-z]+-v\d+\.(webm|mp4|webp)$/)
        expect(statSync(join(PUBLIC, src)).size, src).toBeLessThanOrEqual(MAX_BYTES)
      }
    }
  })

  it('has nothing for a page without a recording, whatever its name', () => {
    expect(clipFor('work/norav')).toBeUndefined()
    expect(clipFor('constructor')).toBeUndefined()
  })
})

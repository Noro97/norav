import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { demoStill } from '../demoStills'

const PUBLIC = join(__dirname, '../../../../public')

describe('demoStill', () => {
  it('gives each live demo a still the site serves', () => {
    for (const page of ['demos/nexusroute', 'demos/omnigrid', 'demos/filtergraph', 'demos/merchforge']) {
      const still = demoStill(page)
      expect(still, page).toMatchObject({ width: 640, height: 400 })
      expect(existsSync(join(PUBLIC, still!.src)), page).toBe(true)
    }
  })

  it('has nothing for any other page, whatever its name', () => {
    expect(demoStill('work/norav')).toBeUndefined()
    expect(demoStill('constructor')).toBeUndefined()
  })
})

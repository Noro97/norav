import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LogisticsBlueprint } from '../blueprints/logistics'

describe("NexusRoute's blueprint", () => {
  it('shows a picture of the map at rest, sized before it loads and hidden from screen readers', () => {
    const { container } = render(<LogisticsBlueprint />)
    const picture = container.querySelector('img')!
    expect(picture.getAttribute('src')).toBe('/assets/demos/nexusroute-map-v2.webp')
    expect(picture.getAttribute('alt')).toBe('')
    expect([picture.getAttribute('width'), picture.getAttribute('height')]).toEqual(['738', '552'])
    expect(picture.getAttribute('fetchpriority')).toBe('high')
  })

  it('ships the picture, small enough to paint first on a phone', () => {
    const file = join(process.cwd(), 'public/assets/demos/nexusroute-map-v2.webp')
    expect(existsSync(file)).toBe(true)
    expect(statSync(file).size).toBeLessThan(40_000)
    // Chrome has written both kinds of WebP. An extended one (VP8X, with a colour profile) keeps
    // the canvas's width and height, less one, as 24-bit numbers from byte 24; a plain lossy one
    // (VP8) keeps them as 14-bit numbers at bytes 26 and 28.
    const header = readFileSync(file)
    const format = header.toString('latin1', 12, 16)
    expect(['VP8X', 'VP8 ']).toContain(format)
    const size =
      format === 'VP8X'
        ? [header.readUIntLE(24, 3) + 1, header.readUIntLE(27, 3) + 1]
        : [header.readUInt16LE(26) & 0x3fff, header.readUInt16LE(28) & 0x3fff]
    expect(size).toEqual([738, 552])
  })
})

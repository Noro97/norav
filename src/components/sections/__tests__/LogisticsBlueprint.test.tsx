import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LogisticsBlueprint } from '../blueprints/logistics'

describe("NexusRoute's blueprint", () => {
  it('shows a picture of the map at rest, sized before it loads and hidden from screen readers', () => {
    const { container } = render(<LogisticsBlueprint />)
    const picture = container.querySelector('img')!
    expect(picture.getAttribute('src')).toBe('/assets/demos/nexusroute-map-v1.webp')
    expect(picture.getAttribute('alt')).toBe('')
    expect([picture.getAttribute('width'), picture.getAttribute('height')]).toEqual(['724', '542'])
    expect(picture.getAttribute('fetchpriority')).toBe('high')
  })

  it('ships the picture, small enough to paint first on a phone', () => {
    const file = join(process.cwd(), 'public/assets/demos/nexusroute-map-v1.webp')
    expect(existsSync(file)).toBe(true)
    expect(statSync(file).size).toBeLessThan(40_000)
    // Chrome writes an extended WebP (VP8X, for its colour profile): the canvas's width and
    // height, less one, as 24-bit numbers from byte 24.
    const header = readFileSync(file)
    expect(header.toString('latin1', 12, 16)).toBe('VP8X')
    expect([header.readUIntLE(24, 3) + 1, header.readUIntLE(27, 3) + 1]).toEqual([724, 542])
  })
})

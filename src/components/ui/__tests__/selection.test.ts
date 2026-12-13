import { beforeAll, describe, expect, it } from 'vitest'
import { loadUtilities, selectorOf } from '../../../__tests__/stylesheet'
import { CHOSEN, UNCHOSEN } from '../selection'

/**
 * The chosen state against the real stylesheet: every class compiles, and the
 * chosen one is drawn in the ink, not in either accent.
 */
let utilities: (candidates: string[]) => string

beforeAll(async () => {
  utilities = await loadUtilities()
})

describe.each([
  ['CHOSEN', CHOSEN],
  ['UNCHOSEN', UNCHOSEN],
])('%s', (_, classes) => {
  it.each(classes.split(/\s+/))('compiles %s', (cls) => {
    expect(utilities([cls]), `${cls} compiles to nothing`).toContain(`${selectorOf(cls)} {`)
  })
})

it('paints the chosen option in the ink: coral is for actions and green for the open dot and a live state (D5)', () => {
  const css = utilities(CHOSEN.split(/\s+/))
  expect(css).toMatch(/border-color: var\(--color-ink\)/)
  expect(css).toMatch(/\bcolor: var\(--color-ink\)/)
  expect(css).not.toMatch(/--color-(cyan|crimson)-/)
})

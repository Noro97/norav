import { describe, expect, it } from 'vitest'
import { PAGE_TITLE, SECTION_HEADING, SECTION_INTRO, unbroken } from '../section'

describe('section text', () => {
  it('lets a heading and its intro use the whole line (owner, 2026-12-19)', () => {
    for (const classes of [SECTION_HEADING, PAGE_TITLE, SECTION_INTRO]) {
      expect(classes).not.toMatch(/max-w-|text-balance/)
    }
  })

  it('keeps a hyphenated word whole, and leaves a dash or a number range alone', () => {
    expect(unbroken('Ищете senior fullstack-инженера?')).toBe('Ищете senior fullstack-\u2060инженера?')
    expect(unbroken('2018 - 2026, 9-5')).toBe('2018 - 2026, 9-5')
  })
})

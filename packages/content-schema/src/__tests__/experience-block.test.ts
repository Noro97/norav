import { describe, expect, it } from 'vitest'
import { experienceBlock, validateBlockSettings } from '../blocks'
import type { ExperienceSettings } from '../blocks'

const saved = { showImages: false, compact: true, linkHref: '/about' }

const limitOf = (settings: Record<string, unknown>) => {
  const result = validateBlockSettings('experience', settings)
  return result.ok ? (result.data as ExperienceSettings).limit : result.issues
}

describe('experience block: how many roles it shows (S29)', () => {
  it('shows every role for a block saved before the setting, so a merge changes nothing published', () => {
    const result = validateBlockSettings('experience', saved)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data).not.toHaveProperty('limit')
  })

  it('takes a number of roles, from the newest', () => {
    expect(limitOf({ ...saved, limit: 3 })).toBe(3)
  })

  it("reads the admin's cleared field, which it saves as 0, as every role", () => {
    expect(limitOf({ ...saved, limit: 0 })).toBeUndefined()
  })

  it.each([
    [1.5, 'part of a role'],
    [-1, 'fewer than none'],
    [21, 'more than a timeline needs'],
    [Number.NaN, 'what the admin saves for words in the field'],
  ])('refuses %s, %s', (limit) => {
    expect(limitOf({ ...saved, limit })).toEqual([expect.objectContaining({ path: 'limit' })])
  })

  it('is a number in the form, once for every language', () => {
    expect(experienceBlock.form.find((field) => field.field === 'limit')).toMatchObject({
      control: 'number',
      source: 'settings',
    })
  })
})

describe('experience block: the link to every role (S29)', () => {
  const takes = (linkHref: string) => validateBlockSettings('experience', { ...saved, linkHref }).ok

  it.each([
    ['/about', 'a page of this site'],
    ['#experience', "a section's anchor, which the site turns into its page"],
    ['https://example.com/cv', 'a full address'],
    ['', 'a cleared field, which means no link'],
  ])('takes %j, %s', (linkHref) => {
    expect(takes(linkHref)).toBe(true)
  })

  it.each([
    ['javascript:alert(1)', 'a script'],
    ['data:text/html,<p>x</p>', 'a page made of the link itself'],
    ['//example.com', 'a path that names another host'],
    ['/\\example.com', 'a backslash a browser reads as a slash'],
    ['/\t/example.com', 'a tab a browser drops'],
    ['http://example.com', 'an address that isn’t https'],
  ])('refuses %j, %s, since publish passes settings to the page unchecked', (linkHref) => {
    expect(takes(linkHref)).toBe(false)
  })
})

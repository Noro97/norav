import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isLocalizedField, mergeLocale, pickLocalized } from '..'
import { PROFILE_FORM, profileSchema } from '../profile'

const migration = readFileSync(
  resolve(__dirname, '../../../../db/migrations/0032_the_profile_facts_have_one_home.sql'),
  'utf8',
)
const seeded = () => JSON.parse(migration.match(/\$json\$([\s\S]*?)\$json\$/)![1]!)
const PROFILE = seeded()

describe('the profile', () => {
  it('seeds a value the schema accepts', () => {
    expect(profileSchema.parse(seeded())).toEqual(seeded())
  })

  it('refuses what the site could not render', () => {
    expect(profileSchema.safeParse({ ...PROFILE, name: '' }).success).toBe(false)
    expect(profileSchema.safeParse({ ...PROFILE, email: 'not an address' }).success).toBe(false)
    expect(profileSchema.safeParse({ ...PROFILE, links: { ...PROFILE.links, github: 'Noro97' } }).success).toBe(false)
  })

  it('lets the optional link be empty', () => {
    const links = { ...PROFILE.links, telegram: '' }
    expect(profileSchema.safeParse({ ...PROFILE, links }).success).toBe(true)
  })

  it('has an input in its form for every field', () => {
    const inForm = PROFILE_FORM.map((field) => field.field).sort()
    expect(inForm).toEqual(Object.keys(profileSchema.shape).sort())
    const location = PROFILE_FORM.find((field) => field.field === 'location')!
    expect(location.fields!.map((field) => field.field).sort()).toEqual(
      Object.keys(profileSchema.shape.location.shape).sort(),
    )
  })
})

describe('the profile’s translation', () => {
  const localized = (path: string[]) => {
    let fields = PROFILE_FORM
    let field = fields.find((candidate) => candidate.field === path[0])
    for (const name of path.slice(1)) {
      fields = field?.fields ?? []
      field = fields.find((candidate) => candidate.field === name)
    }
    if (!field) throw new Error(`No field ${path.join('.')}`)
    return isLocalizedField(field)
  }

  it('translates the words a reader sees', () => {
    for (const path of [['name'], ['headline'], ['jobTitle'], ['location', 'city'], ['roles', 'role'], ['projects', 'summary'], ['skills', 'group'], ['skills', 'items']]) {
      expect(localized(path), path.join('.')).toBe(true)
    }
  })

  it('shares addresses, codes and names that are the same in every language', () => {
    for (const path of [['email'], ['links', 'github'], ['location', 'countryCode'], ['location', 'timezone'], ['roles', 'company'], ['projects', 'name'], ['knowsAbout', 'name']]) {
      expect(localized(path), path.join('.')).toBe(false)
    }
  })

  it('reads a translation of its words over the English, which a version before translations still is', () => {
    const words = pickLocalized(PROFILE_FORM, { ...PROFILE, headline: 'Заголовок', email: 'other@example.test' })
    expect(words).not.toHaveProperty('email')
    const merged = mergeLocale(PROFILE, words)
    expect(profileSchema.parse(merged)).toMatchObject({ headline: 'Заголовок', email: PROFILE.email })
    expect(profileSchema.parse(mergeLocale(PROFILE, {}))).toEqual(PROFILE)
  })

  it('reads the stack in the translation’s words, group by group, and the rest in English', () => {
    const [first, ...rest] = PROFILE.skills
    const words = pickLocalized(PROFILE_FORM, { skills: [{ group: 'Фронтенд', items: 'React 19, дизайн-системы' }] })
    const merged = profileSchema.parse(mergeLocale(PROFILE, words))
    expect(first).toBeDefined()
    expect(merged.skills).toEqual([{ group: 'Фронтенд', items: 'React 19, дизайн-системы' }, ...rest])
    expect(merged.name).toBe(PROFILE.name)
  })
})

import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const LOCALES_DIR = resolve(__dirname, '../locales')
const NAMESPACES = readdirSync(join(LOCALES_DIR, 'en')).map((file) => file.replace(/\.json$/, ''))

const strings = (locale: string, namespace: string) =>
  JSON.parse(readFileSync(join(LOCALES_DIR, locale, `${namespace}.json`), 'utf8')) as Record<string, string>

const variables = (text: string) => [...text.matchAll(/\{\{\s*(\w+)/g)].map(([, name]) => name).sort()

/** Counted strings have a key for each of the language's own plural forms, so Russian has two more than English. */
const PLURAL = /_(?:zero|one|two|few|many|other)$/
const stem = (key: string) => key.replace(PLURAL, '')
const stems = (table: Record<string, string>) => [...new Set(Object.keys(table).map(stem))].sort()

/**
 * A page fetches the strings of its own language only, so a Russian page has no English
 * to fall back on: a key the Russian file lacks would show as the key itself.
 */
describe.each(NAMESPACES)('the %s strings', (namespace) => {
  const en = strings('en', namespace)
  const ru = strings('ru', namespace)

  it('have the same keys in Russian as in English', () => {
    expect(stems(ru)).toEqual(stems(en))
  })

  it.each([
    ['en', en],
    ['ru', ru],
  ])('have every plural form of %s where they are counted', (locale, table) => {
    const forms = new Intl.PluralRules(locale).resolvedOptions().pluralCategories
    const counted = [...new Set(Object.keys(table).filter((key) => PLURAL.test(key)).map(stem))]
    for (const key of counted) expect(Object.keys(table)).toEqual(expect.arrayContaining(forms.map((form) => `${key}_${form}`)))
  })

  it('fill the same variables in Russian as in English', () => {
    for (const [key, text] of Object.entries(ru)) {
      const english = en[key] ?? en[`${stem(key)}_other`]
      expect(variables(text), key).toEqual(variables(english ?? ''))
    }
  })
})

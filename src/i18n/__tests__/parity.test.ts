import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const LOCALES_DIR = resolve(__dirname, '../locales')
const NAMESPACES = readdirSync(join(LOCALES_DIR, 'en')).map((file) => file.replace(/\.json$/, ''))

const strings = (locale: string, namespace: string) =>
  JSON.parse(readFileSync(join(LOCALES_DIR, locale, `${namespace}.json`), 'utf8')) as Record<string, string>

const variables = (text: string) => [...text.matchAll(/\{\{\s*(\w+)/g)].map(([, name]) => name).sort()

/**
 * A page fetches the strings of its own language only, so a Russian page has no English
 * to fall back on: a key the Russian file lacks would show as the key itself.
 */
describe.each(NAMESPACES)('the %s strings', (namespace) => {
  const en = strings('en', namespace)
  const ru = strings('ru', namespace)

  it('have the same keys in Russian as in English', () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort())
  })

  it('fill the same variables in Russian as in English', () => {
    for (const [key, text] of Object.entries(en)) expect(variables(ru[key] ?? ''), key).toEqual(variables(text))
  })
})

import { describe, expect, it } from 'vitest'
import { impactStripBlock, validateBlockContent, type ImpactStripContent } from '../blocks'
import { pickLocalized } from '../define-block'
import { mergeLocale } from '../locales'

const stat = { value: 10, prefix: '', suffix: 'M+', label: 'monthly users', source: 'MTS Web Services' }
const strip = (extra: Record<string, unknown>) => ({ label: 'Evidence', stats: [{ ...stat, ...extra }] })

describe('impact strip: a link to the proof', () => {
  it('still accepts a stat with no link, as every published one is', () => {
    expect(validateBlockContent('impact_strip', strip({}))).toMatchObject({ ok: true })
    expect(validateBlockContent('impact_strip', impactStripBlock.defaults.content)).toMatchObject({ ok: true })
  })

  it('takes a page of this site or a full address', () => {
    for (const href of ['/about', '/work/proof', 'https://github.com/Noro97']) {
      expect(validateBlockContent('impact_strip', strip({ href })), href).toMatchObject({ ok: true })
    }
  })

  it('reads an emptied field as no link', () => {
    expect(validateBlockContent('impact_strip', strip({ href: '' }))).toMatchObject({ ok: true })
  })

  it('refuses anything a link to the proof should not be', () => {
    // A browser reads a backslash as a slash and drops tabs, so both of the last two would lead off the site.
    for (const href of ['javascript:alert(1)', '//evil.example', 'http://norav.dev/about', 'about', 'data:text/html,x', '/\\evil.example', '/\t/evil.example']) {
      const result = validateBlockContent('impact_strip', strip({ href }))
      expect(result.ok, href).toBe(false)
      if (!result.ok) expect(result.issues[0]?.path).toBe('stats.0.href')
    }
  })

  it('is the same in every language: kept out of the translation, and restored from the English', () => {
    const source = strip({ href: '/about' }) as ImpactStripContent
    const translation = pickLocalized(impactStripBlock.form, {
      ...source,
      stats: [{ ...source.stats[0], label: 'пользователей в месяц', source: 'MTS Web Services' }],
    }) as ImpactStripContent

    expect(translation.stats[0]).not.toHaveProperty('href')
    expect(mergeLocale(source, translation).stats[0]).toMatchObject({ href: '/about', label: 'пользователей в месяц' })
  })

  it('is edited in the admin with the number, once for every language', () => {
    const stats = impactStripBlock.form.find((field) => field.field === 'stats')
    const href = stats?.fields?.find((field) => field.field === 'href')
    expect(href).toMatchObject({ control: 'text', localized: false })
  })
})

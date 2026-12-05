import { beforeEach, describe, expect, it, vi } from 'vitest'

type I18nModule = typeof import('../index')

let i18n: I18nModule['default']
let loadLanguage: I18nModule['loadLanguage']
let loadNamespaces: (typeof import('../lazy-namespaces'))['loadNamespaces']

// Each test starts as a page does: fresh modules, and index.ts's init rebuilding i18next's
// store with nothing but the English common strings, in English.
beforeEach(async () => {
  vi.resetModules()
  ;({ default: i18n, loadLanguage } = await import('../index'))
  ;({ loadNamespaces } = await import('../lazy-namespaces'))
})

describe('loadNamespaces', () => {
  it('leaves a page with only the common strings until a section asks for more', () => {
    expect(i18n.hasResourceBundle('en', 'common')).toBe(true)
    expect(i18n.hasResourceBundle('en', 'projects')).toBe(false)
    expect(i18n.hasResourceBundle('en', 'terminal')).toBe(false)
  })

  it('loads what a section asks for, in the page language only', async () => {
    await loadNamespaces(['projects'])
    expect(i18n.t('projects:caseStudy.context')).toBe('Context')
    expect(i18n.hasResourceBundle('ru', 'projects')).toBe(false)
    expect(i18n.hasResourceBundle('en', 'terminal')).toBe(false)
  })

  it('follows the language the page is in', async () => {
    await loadLanguage('ru')
    await loadNamespaces(['projects', 'terminal'])
    expect(i18n.t('projects:caseStudy.context')).toBe('Контекст')
    expect(i18n.t('terminal:help.title')).toBe('Доступные команды:')
  })

  it('loads English for a language the site has no strings in', async () => {
    await i18n.changeLanguage('de')
    await loadNamespaces(['terminal'])
    expect(i18n.t('terminal:help.title')).toBe('Available commands:')
  })

  it('keeps strings that are already loaded', async () => {
    await loadNamespaces(['projects'])
    i18n.addResource('en', 'projects', 'caseStudy.context', 'Kept')
    await loadNamespaces(['projects'])
    expect(i18n.t('projects:caseStudy.context')).toBe('Kept')
  })
})

import { describe, expect, it } from 'vitest'
import i18n, { loadLanguage } from '../index'

describe('loadLanguage', () => {
  it('loads the Russian strings only when asked, and switches to them', async () => {
    expect(i18n.hasResourceBundle('ru', 'common')).toBe(false)
    await loadLanguage('ru')
    expect(i18n.language).toBe('ru')
    expect(i18n.t('writing.back')).toBe('Все заметки')
    // The Russian chunk sits on the critical path of every Russian page, so it carries the
    // common strings only. The rest come with the sections that read them.
    expect(i18n.hasResourceBundle('ru', 'projects')).toBe(false)
    expect(i18n.hasResourceBundle('ru', 'terminal')).toBe(false)
    await loadLanguage('en')
    expect(i18n.t('writing.back')).toBe('All writing')
  })
})

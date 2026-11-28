import { describe, expect, it } from 'vitest'
import i18n, { loadLanguage } from '../index'

describe('loadLanguage', () => {
  it('loads the Russian strings only when asked, and switches to them', async () => {
    expect(i18n.hasResourceBundle('ru', 'common')).toBe(false)
    await loadLanguage('ru')
    expect(i18n.language).toBe('ru')
    expect(i18n.t('writing.back')).toBe('Все заметки')
    await loadLanguage('en')
    expect(i18n.t('writing.back')).toBe('All writing')
  })
})

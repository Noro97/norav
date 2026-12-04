import i18n from 'i18next'
import type { Locale } from '@norav/content-schema'
import { initReactI18next } from 'react-i18next'

import commonEn from './locales/en/common.json'

i18n
  .use(initReactI18next)
  .init({
    // Every page reads these. The rest come with the sections that read them (./lazy-namespaces).
    resources: {
      en: {
        common: commonEn,
      },
    },
    lng: 'en',
    fallbackLng: 'en',
    defaultNS: 'common',
    keySeparator: false,
    showSupportNotice: false,
    interpolation: {
      escapeValue: false,
    },
  })

/**
 * Switches the code's strings to a language, loading its common strings first if it
 * isn't English. English ships with every page; Russian comes as its own chunk (`./russian`).
 */
export async function loadLanguage(locale: Locale): Promise<void> {
  if (locale !== 'en' && !i18n.hasResourceBundle(locale, 'common')) {
    const { addRussian } = await import('./russian')
    addRussian()
  }
  if (i18n.language !== locale) await i18n.changeLanguage(locale)
}

export default i18n

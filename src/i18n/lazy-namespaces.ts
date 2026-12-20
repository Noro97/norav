import i18n from 'i18next'
// Its own file: a value from the package index would pull zod into the entry.
import { isLocale, SOURCE_LOCALE, type Locale } from '@norav/content-schema/locales'

/** Strings only some sections read: Proof's demo and the case studies, and the terminal. */
export const LAZY_NAMESPACES = ['projects', 'terminal'] as const
export type LazyNamespace = (typeof LAZY_NAMESPACES)[number]

type StringsModule = Promise<{ default: Record<string, string> }>

// Literal paths, so each file is a chunk of its own and the entry carries none of them.
const LOADERS: Record<Locale, Record<LazyNamespace, () => StringsModule>> = {
  en: {
    projects: () => import('./locales/en/projects.json'),
    terminal: () => import('./locales/en/terminal.json'),
  },
  ru: {
    projects: () => import('./locales/ru/projects.json'),
    terminal: () => import('./locales/ru/terminal.json'),
  },
}

/** The page's language, or English for one the site has no strings in. */
function pageLocale(): Locale {
  const base = i18n.language?.split('-')[0]
  return isLocale(base) ? base : SOURCE_LOCALE
}

/**
 * Adds the strings a section reads, in one language only: the page's, unless told
 * otherwise. A section waits for this before its first render (src/content/blocks.tsx),
 * so a prerendered page has them before it hydrates, as it has Russian through
 * `loadLanguage`. What is already loaded is left alone.
 */
export async function loadNamespaces(namespaces: readonly LazyNamespace[], locale: Locale = pageLocale()): Promise<void> {
  await Promise.all(
    namespaces
      .filter((namespace) => !i18n.hasResourceBundle(locale, namespace))
      .map(async (namespace) => {
        const { default: strings } = await LOADERS[locale][namespace]()
        i18n.addResourceBundle(locale, namespace, strings, true, true)
      }),
  )
}

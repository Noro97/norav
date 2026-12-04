import i18n from 'i18next'
import common from './locales/ru/common.json'

/**
 * The Russian strings every page reads. A Russian page fetches them as one chunk,
 * preloaded beside its snapshot; an English page never loads them. The rest come with
 * the sections that read them (./lazy-namespaces).
 */
export function addRussian(): void {
  i18n.addResourceBundle('ru', 'common', common, true, true)
}

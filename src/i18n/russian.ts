import i18n from 'i18next'
import common from './locales/ru/common.json'
import projects from './locales/ru/projects.json'
import terminal from './locales/ru/terminal.json'

/**
 * The code's own Russian strings. One module, so a Russian page fetches them as one
 * chunk, preloaded beside its snapshot; an English page never loads them.
 */
export function addRussian(): void {
  i18n.addResourceBundle('ru', 'common', common, true, true)
  i18n.addResourceBundle('ru', 'projects', projects, true, true)
  i18n.addResourceBundle('ru', 'terminal', terminal, true, true)
}

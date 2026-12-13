import { useAnchorPages, useContent } from './ContentProvider'
import { resolveLink } from './links'

/**
 * A link a block keeps in its settings, as a route in the page's language. `useBlock` gives
 * content links the language prefix; settings are the same in every language, so they don't
 * get it on the way in, and a section asks here.
 */
export function useSettingLink(): (value: string) => string {
  const { snapshot, locale } = useContent()
  const anchorPages = useAnchorPages()
  const pageSlugs = new Set(snapshot.pages.map((page) => page.slug))
  return (value) => (value ? resolveLink(value, anchorPages, pageSlugs, locale) : '')
}

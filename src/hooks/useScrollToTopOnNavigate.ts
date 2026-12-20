import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * A new page starts at its top, or at the section its address names; going back
 * returns to where the reader was.
 *
 * The router keeps the window where it was, so following a link from the
 * bottom of one page landed at the bottom of the next. So a link — a push or a
 * replace — scrolls to the top, a link to the page the reader is on included.
 * Back and forward are a POP, and there the browser's own scroll restoration
 * puts the reader back where they left, which is what the back button promises.
 *
 * A change of the query alone, which is how a tool is chosen on About, keeps
 * the reader where they are.
 *
 * A fragment that names a section of the page (`/work#case-studies`, S30) lands there
 * instead: on a link, and on arrival from an address typed or shared, which
 * the browser can't do itself because the section's wrapper has no id and no
 * box. The section's `scroll-margin-top` (index.css) keeps it clear of the
 * fixed menu. A preview key may ride beside the section, after an `&`.
 *
 * Instant, not smooth: the page is smooth-scrolled (index.css), but a reader
 * who has just arrived has nowhere to have come from. And before the paint, so
 * the new page never shows a frame at the old one's scroll, and a page
 * transition captures it at its top.
 */
export function useScrollToTopOnNavigate() {
  const { pathname, search, hash, key } = useLocation()
  const type = useNavigationType()
  const shown = useRef({ pathname, search })
  const arrived = useRef(false)
  useLayoutEffect(() => {
    const was = shown.current
    shown.current = { pathname, search }
    const first = !arrived.current
    arrived.current = true
    const section = sectionNamed(hash)
    if (first) {
      section?.scrollIntoView({ block: 'start', behavior: 'instant' })
      return
    }
    if (type === 'POP') return
    if (was.pathname === pathname && was.search !== search) return
    if (section) section.scrollIntoView({ block: 'start', behavior: 'instant' })
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, search, hash, key, type])
}

/** The section a fragment names, as BlockRenderer marks it: the first box inside its wrapper. */
function sectionNamed(hash: string): Element | null {
  const name = hash.slice(1).split('&')[0]
  if (!name) return null
  const wrapper = [...document.querySelectorAll<HTMLElement>('[data-section]')].find((element) => element.dataset.section === name)
  return wrapper?.firstElementChild ?? null
}

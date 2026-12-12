import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * A new page starts at its top; going back returns to where the reader was.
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
 * Instant, not smooth: the page is smooth-scrolled (index.css), but a reader
 * who has just arrived has nowhere to have come from. And before the paint, so
 * the new page never shows a frame at the old one's scroll, and a page
 * transition captures it at its top.
 */
export function useScrollToTopOnNavigate() {
  const { pathname, search, key } = useLocation()
  const type = useNavigationType()
  const shown = useRef({ pathname, search })
  useLayoutEffect(() => {
    const was = shown.current
    shown.current = { pathname, search }
    if (type === 'POP') return
    if (was.pathname === pathname && was.search !== search) return
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, search, key, type])
}

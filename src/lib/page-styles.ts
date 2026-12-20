/**
 * Turns on the whole stylesheet. A prerendered page carries only the rules its own markup uses
 * (scripts/inline-stylesheet.mjs), and the app draws more than that: an open menu, the next page.
 * So the app waits for this before it starts. The file is on its way since the page's head.
 */
/** A file stuck on the way costs the page some of its looks, never its app. */
const AT_MOST_MS = 3000

export function loadPageStyles(): Promise<void> {
  const link = document.querySelector<HTMLLinkElement>('head link[rel="stylesheet"][disabled]')
  if (!link) return Promise.resolve()
  return new Promise((resolve) => {
    link.onload = link.onerror = () => resolve()
    setTimeout(resolve, AT_MOST_MS)
    link.disabled = false
  })
}

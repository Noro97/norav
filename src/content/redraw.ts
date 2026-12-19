/** Which build this tab runs: the entry's file name changes with every one. */
const BUILD = import.meta.url

/**
 * For code a page can't be drawn without, and couldn't fetch: a tab older than the deploy asks
 * for files that are gone. Left to React, the failure takes down the whole page. The server
 * has the page at this address, so the browser asks for it, and gets the current build with it.
 *
 * Once per visit to an address, which the history entry remembers across the reload. If the
 * file can't be fetched then either, nothing more happens: what asked for it keeps waiting,
 * and the prerendered section stays as the server drew it.
 */
export function redrawFromServer(error: unknown): Promise<never> {
  console.error(error)
  const state = window.history.state as { redrawn?: string } | null
  if (state?.redrawn !== BUILD) {
    window.history.replaceState({ ...state, redrawn: BUILD }, '')
    window.location.reload()
  }
  return new Promise(() => {})
}

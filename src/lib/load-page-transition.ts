import type * as PageTransition from './page-transition'

/**
 * The page transition's code is its own chunk, fetched when a link is first
 * pointed at, focused or touched, as the next page's sections are. A click
 * before it arrives navigates as it always has; so does every click in a browser
 * without view transitions, which never fetches it.
 */
let loaded: typeof PageTransition | undefined
let loading: Promise<unknown> | undefined

export function loadPageTransition(): Promise<unknown> {
  if (typeof document.startViewTransition !== 'function') return Promise.resolve()
  loading ??= import('./page-transition').then(
    (module) => {
      loaded = module
    },
    () => {
      loading = undefined
    },
  )
  return loading
}

export const loadedPageTransition = (): typeof PageTransition | undefined => loaded

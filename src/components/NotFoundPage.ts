import { preloadable } from '@/content/preloadable'

/**
 * The not-found page, in a chunk of its own: only an address nobody published
 * draws it. main.tsx fetches it before drawing 404.html, so the build's map is
 * replaced by the same map rather than by an empty page.
 */
export const NotFoundPage = preloadable<object>(async () => ({ default: (await import('./NotFound')).NotFound }))

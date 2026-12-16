import { preloadable } from '@/content/preloadable'
import type { Post } from '@/content/posts'

/**
 * A post, in a chunk of its own: only `/writing/<post>` draws it, so the other pages'
 * entry doesn't carry it (2026-12-16, for the header's phone menu). main.tsx fetches it
 * before hydrating a post, so the prerendered post stays as it was painted.
 */
export const LazyPostPage = preloadable<{ post: Post }>(async () => ({ default: (await import('./PostPage')).PostPage }))

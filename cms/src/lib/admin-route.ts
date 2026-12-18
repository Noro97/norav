import type { Locale } from '@norav/content-schema'
import { ROOT_SLUG, SLUG } from './pages'

/** Where the admin is: one screen, and on two of them the thing open in it. */
export type WorkspaceView =
  /** What changed, what is live and what needs fixing: the first screen. */
  | { kind: 'dashboard' }
  | { kind: 'page'; slug: string }
  | { kind: 'collection'; key: string }
  | { kind: 'theme' }
  /** The library, and the file open in it, or its trash or unused files. */
  | { kind: 'media'; id?: string; section?: MediaSection }
  | { kind: 'profile' }
  /** The writing: every post, and the one open in the editor if any. */
  | { kind: 'posts'; id?: string }
  /** Every published version, and a way back to one. */
  | { kind: 'history' }
  /** Removed pages, sections, rows and posts, each with a way back. */
  | { kind: 'trash' }
  /** Old addresses that send their readers on. */
  | { kind: 'redirects' }
  /** Every change ever made, newest first. */
  | { kind: 'audit' }
  /** What each translation needs: missing, behind English or ready. */
  | { kind: 'translations' }
  /** The password, two-factor sign-in and the open sessions. */
  | { kind: 'account' }
  /** An address the admin never wrote: said so, rather than quietly showing Pages. */
  | { kind: 'missing'; hash: string }

export type MediaSection = 'trash' | 'unused'
const MEDIA_SECTIONS: readonly string[] = ['trash', 'unused'] satisfies MediaSection[]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Where the admin opens when the address names no screen. */
export const HOME_VIEW: WorkspaceView = { kind: 'dashboard' }
/** The Pages screen, on the home page. */
export const PAGES_VIEW: WorkspaceView = { kind: 'page', slug: ROOT_SLUG }

const KEY = /^[a-z0-9_-]+$/i

/**
 * The view as the address's hash, so a reload lands where you were and the
 * browser's Back goes to the screen before. A hash rather than routes: the
 * admin stays one client page that owns the database calls (see app/page.tsx).
 */
export function viewToHash(view: WorkspaceView): string {
  switch (view.kind) {
    case 'page':
      return `#/pages/${view.slug}`
    case 'collection':
      return `#/collections/${view.key}`
    case 'posts':
      return view.id ? `#/posts/${view.id}` : '#/posts'
    case 'media':
      return view.id ? `#/media/${view.id}` : view.section ? `#/media/${view.section}` : '#/media'
    case 'missing':
      return view.hash
    default:
      return `#/${view.kind}`
  }
}

/** The view a hash names, or null for anything this admin never wrote. */
export function hashToView(hash: string): WorkspaceView | null {
  const path = hash.replace(/^#\/?/, '')
  if (!path) return null
  const [head = '', ...rest] = path.split('/')
  const tail = rest.join('/')

  switch (head) {
    case 'pages':
      return SLUG.test(tail) ? { kind: 'page', slug: tail } : null
    case 'collections':
      return KEY.test(tail) ? { kind: 'collection', key: tail } : null
    case 'posts':
      if (!tail) return { kind: 'posts' }
      return KEY.test(tail) ? { kind: 'posts', id: tail } : null
    case 'media':
      if (!tail) return { kind: 'media' }
      if (MEDIA_SECTIONS.includes(tail)) return { kind: 'media', section: tail as MediaSection }
      return UUID.test(tail) ? { kind: 'media', id: tail.toLowerCase() } : null
    case 'dashboard':
    case 'profile':
    case 'theme':
    case 'history':
    case 'trash':
    case 'redirects':
    case 'audit':
    case 'account':
    case 'translations':
      return tail ? null : { kind: head }
    default:
      return null
  }
}

/**
 * The screen an address opens: the default for no address, the view it names,
 * or "missing" for one that names nothing.
 */
export function resolveHash(hash: string): WorkspaceView {
  if (!hash.replace(/^#\/?/, '')) return HOME_VIEW
  return hashToView(hash) ?? { kind: 'missing', hash }
}

export function sameView(a: WorkspaceView, b: WorkspaceView): boolean {
  return viewToHash(a) === viewToHash(b)
}

/** The fields of a page's search listing that a link can open on. */
export type ListingField = 'title' | 'description' | 'image'

/**
 * Where a search hit, the palette, the dashboard or the Translations screen
 * sends the editor: a section or a row and a field in it, a post, a page's
 * search listing or the profile, in a language.
 */
export type RevealTarget =
  | { kind: 'section'; slug: string; id: string; locale?: Locale; field?: string }
  | { kind: 'row'; collection: string; id: string; locale?: Locale; field?: string }
  | { kind: 'post'; id: string; locale?: Locale }
  | { kind: 'seo'; slug: string; locale?: Locale; field?: ListingField }
  | { kind: 'profile'; locale?: Locale }

/** The screen a reveal opens. */
export function revealScreen(target: RevealTarget): WorkspaceView {
  switch (target.kind) {
    case 'section':
    case 'seo':
      return { kind: 'page', slug: target.slug }
    case 'row':
      return { kind: 'collection', key: target.collection }
    case 'post':
      return { kind: 'posts', id: target.id }
    case 'profile':
      return { kind: 'profile' }
  }
}

import { ROOT_SLUG, SLUG } from './pages'

/** Where the admin is: one screen, and on two of them the thing open in it. */
export type WorkspaceView =
  | { kind: 'page'; slug: string }
  | { kind: 'collection'; key: string }
  | { kind: 'theme' }
  | { kind: 'media' }
  | { kind: 'profile' }
  /** The writing: every post, and the one open in the editor if any. */
  | { kind: 'posts'; id?: string }
  /** Every published version, and a way back to one. */
  | { kind: 'history' }
  /** An address the admin never wrote: said so, rather than quietly showing Pages. */
  | { kind: 'missing'; hash: string }

export const HOME_VIEW: WorkspaceView = { kind: 'page', slug: ROOT_SLUG }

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
    case 'profile':
    case 'theme':
    case 'history':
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

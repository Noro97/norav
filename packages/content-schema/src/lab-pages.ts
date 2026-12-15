/**
 * The Lab's pages on this site and the frame each exhibit runs in: this site's half of
 * "The embed contract" in docs/plan/lab.md. Creative-Lab holds the other half, in
 * apps/portfolio/src/app/embed.ts.
 *
 * No zod: the site's Lab sections import this, and the schemas must not come with them.
 */
import { SOURCE_LOCALE, type Locale } from './locales'

/** The Lab's index, a page of this site. English only: vercel.json sends /ru/lab here. */
export const LAB_INDEX_PATH = '/lab'

/**
 * Whether a page is one of the Lab's, which are English only: vercel.json sends /ru/lab and
 * everything under it to /lab/. `isRedirectedByServer` is the general rule, and the prerender
 * uses it; this is the part of it the site's entry can afford, kept equal to it by a test.
 */
export function isLabSlug(slug: string): boolean {
  return slug === 'lab' || slug.startsWith('lab/')
}

/**
 * Whether a language's snapshot carries a page. The Lab's pages are English only and no
 * Russian address shows them, so only the source language's does: the Russian snapshot
 * would otherwise spend its gzip budget on English nobody reads there (2.2 KB at version 53).
 * The CMS publishes by this and lists translations by it.
 */
export function carriesPage(locale: Locale, slug: string): boolean {
  return locale === SOURCE_LOCALE || !isLabSlug(slug)
}

/** The address vercel.json rewrites to the Lab's index.html, for the frame. */
export const LAB_EMBED_PATH = '/lab/embed'

/**
 * Paths under /lab/ that vercel.json hands to the Lab's deployment: the frame, the Lab's
 * build and its posters. No exhibit may take one as its id, since its page is /lab/<id>.
 */
export const LAB_RESERVED_IDS: readonly string[] = ['embed', 'assets', 'posters']

/** What every message from the frame carries, so a page can tell the Lab's from any other. */
export const LAB_CHANNEL = 'norav-lab'

/** The groups of the Lab's index, in the order it lists them (docs/plan/lab.md, "Three groups"). */
export const LAB_GROUPS = ['projects', 'webgl', 'games'] as const

export type LabGroup = (typeof LAB_GROUPS)[number]

/** The frame's address for an exhibit: the Lab's entry, the embed flag, and the exhibit's hash route. */
export function labFrameSrc(id: string): string {
  return `${LAB_EMBED_PATH}?embed=1#${encodeURIComponent(id)}`
}

export type LabMessage =
  /** The exhibit, or the gate in its place, has drawn. */
  | { type: 'ready'; id: string; title: string }
  /** A "back to the Lab" control inside the frame was pressed. */
  | { type: 'back' }

/**
 * A message from the Lab's frame, read by its shape; null for anything else. Who sent it is
 * the reader's to check first: the frame's window and its origin.
 */
export function readLabMessage(data: unknown): LabMessage | null {
  if (typeof data !== 'object' || data === null) return null
  const message = data as Record<string, unknown>
  if (message.channel !== LAB_CHANNEL) return null
  if (message.type === 'back') return { type: 'back' }
  if (message.type === 'ready' && typeof message.id === 'string' && typeof message.title === 'string') {
    return { type: 'ready', id: message.id, title: message.title }
  }
  return null
}

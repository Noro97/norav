import type { Locale, Snapshot, SnapshotPage } from '@norav/content-schema'
import { isSummary } from '@norav/content-schema/content-split'

/**
 * The published copy, baked into the build: per language a shell, and one chunk per page
 * (vite-content-plugin.ts).
 *
 * It renders the first paint with no round trip to the CMS: the prerendered HTML already
 * holds it, and hydration needs the same copy. The shell holds what every page reads (the
 * settings, the collections, the chrome) and a summary of each page, which is all one page
 * reads of another. A page's own sections are its own chunk. Neither is part of the entry,
 * so content can grow without eating the code's budget, and a page downloads only its own
 * language and its own sections. The prerendered page preloads both beside the entry script
 * (scripts/prerender.mjs), so they download together and hydration doesn't wait an extra
 * round trip.
 */
const SHELLS = {
  en: () => import('virtual:baked-content/en'),
  ru: () => import('virtual:baked-content/ru'),
}

const loading = new Map<string, Promise<SnapshotPage>>()
const loaded = new Map<string, SnapshotPage>()

/**
 * A page's own sections, from its chunk: fetched once, and asked again after a failure. Only
 * for a page the shell summarises.
 */
export function loadBakedPage(locale: Locale, slug: string): Promise<SnapshotPage> {
  const key = `${locale}:${slug}`
  let page = loading.get(key)
  if (!page) {
    page = SHELLS[locale]().then(async (shell) => (await shell.pages[slug]!()).default)
    page.then(
      (value) => loaded.set(key, value),
      () => loading.delete(key),
    )
    loading.set(key, page)
  }
  return page
}

/** A page's own sections once its chunk has come, so a page fetched ahead draws without waiting. */
export function bakedPage(locale: Locale, slug: string): SnapshotPage | undefined {
  return loaded.get(`${locale}:${slug}`)
}

/** The snapshot with one page's own copy in place of its summary. */
export function withPage(snapshot: Snapshot, page: SnapshotPage): Snapshot {
  return { ...snapshot, pages: snapshot.pages.map((each) => (each.slug === page.slug ? page : each)) }
}

/** A language's shell, with the page at `slug` whole when it has a chunk of its own. */
export async function loadBakedSnapshot(locale: Locale, slug: string): Promise<Snapshot> {
  const { default: shell } = await SHELLS[locale]()
  const summary = shell.pages.find((page) => page.slug === slug)
  return isSummary(summary) ? withPage(shell, await loadBakedPage(locale, slug)) : shell
}

/**
 * Every language's snapshot, from the ones this page has.
 *
 * The browser loads only the page's own language. Switching language is a full page
 * load (the switch is a plain link), so the other entry is never read for content;
 * it repeats the loaded one rather than cost a second download. Settings are the same
 * in every language, which is what the terminal and the theme read.
 */
export function bakedSnapshots(loaded: Partial<Record<Locale, Snapshot>>): Record<Locale, Snapshot> {
  const any = loaded.en ?? loaded.ru
  if (!any) throw new Error('bakedSnapshots needs at least one snapshot.')
  return { en: loaded.en ?? any, ru: loaded.ru ?? any }
}

import type { Locale, Snapshot } from '@norav/content-schema'

/**
 * The published copy, baked into the build by `scripts/fetch-content.mjs`, one file per
 * language.
 *
 * It renders the first paint with no round trip to the CMS: the prerendered HTML
 * already holds it, and hydration needs the same copy. Each language is its own chunk,
 * not part of the entry, so that content can grow without eating the code's budget, and
 * a page downloads only its own language. The page preloads that chunk beside the entry
 * script (`vite.config.ts` for English, `scripts/prerender.mjs` for Russian), so the two
 * download together and hydration doesn't wait an extra round trip.
 */
const LOADERS: Record<Locale, () => Promise<{ default: unknown }>> = {
  en: () => import('./snapshot.en.json'),
  ru: () => import('./snapshot.ru.json'),
}

export async function loadBakedSnapshot(locale: Locale): Promise<Snapshot> {
  const { default: snapshot } = await LOADERS[locale]()
  return snapshot as Snapshot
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

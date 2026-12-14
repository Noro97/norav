import { LOCALES, type Locale } from '@norav/content-schema'
import { query } from './db'
import type { MediaUse } from './publish'

/**
 * A picture the publication shows with no words for someone who can't see it:
 * neither the content beside it nor the library has alt text in a locale the
 * site reads it in. A warning, never a block, so content that publishes today
 * still does.
 */
export interface AltWarning {
  id: string
  name: string
  /** The locales it has no alt text in. */
  locales: Locale[]
  /** Where the publication shows it, as a person would name the place. */
  places: string[]
}

export interface DescribedFile {
  id: string
  name: string
  mime: string
  alt: Record<string, string>
}

/** "home · bento_grid", "site settings · profile", "posts · the-first-post". */
export function placeOf(use: Pick<MediaUse, 'page' | 'block'>): string {
  return `${use.page.replace(/^\((.*)\)$/, '$1')} · ${use.block.replace(/^\((.*)\)$/, '$1')}`
}

/** The images among `uses` that miss alt text somewhere, one warning per file. */
export function altGaps(uses: readonly MediaUse[], files: ReadonlyMap<string, DescribedFile>): AltWarning[] {
  const gaps = new Map<string, { file: DescribedFile; locales: Set<Locale>; places: Set<string> }>()
  for (const use of uses) {
    const file = files.get(use.id)
    if (!file?.mime.startsWith('image/') || use.described) continue
    const missing = (use.locale ? [use.locale] : [...LOCALES]).filter((locale) => !file.alt[locale]?.trim())
    if (missing.length === 0) continue
    const gap = gaps.get(file.id) ?? { file, locales: new Set<Locale>(), places: new Set<string>() }
    for (const locale of missing) gap.locales.add(locale)
    gap.places.add(placeOf(use))
    gaps.set(file.id, gap)
  }
  return [...gaps.values()]
    .map(({ file, locales, places }) => ({
      id: file.id,
      name: file.name,
      locales: LOCALES.filter((locale) => locales.has(locale)),
      places: [...places].sort(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** `altGaps` for the files a built publication names, read from the library. */
export async function altWarnings(uses: readonly MediaUse[]): Promise<AltWarning[]> {
  const ids = [...new Set(uses.map((use) => use.id))]
  if (ids.length === 0) return []
  const rows = await query<DescribedFile>(
    `select id, coalesce(nullif(name, ''), regexp_replace(url, '^.*/', '')) as name, mime, alt
       from media where id = any($1::uuid[]) and deleted_at is null`,
    [ids],
  )
  return altGaps(uses, new Map(rows.map((row) => [row.id, row])))
}

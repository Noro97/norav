/** One line of the command palette: an action, a screen, a page or a search hit. */
export interface PaletteEntry {
  id: string
  group: string
  label: string
  detail?: string
  /** More words it answers to, such as a page's slug or an action's other names. */
  keywords?: string
}

function fold(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
}

/**
 * How well an entry answers a query: its label starting with it beats a word
 * in it starting with it, which beats the query anywhere, which beats the
 * query's letters in order (so "nwpg" finds "New page"). Zero for no match.
 */
export function entryScore(entry: PaletteEntry, query: string): number {
  const needle = fold(query.trim())
  if (!needle) return 1
  const label = fold(entry.label)
  if (label.startsWith(needle)) return 5
  if (label.split(/[\s/·›-]+/).some((word) => word.startsWith(needle))) return 4
  if (label.includes(needle)) return 3
  if (entry.keywords && fold(entry.keywords).includes(needle)) return 2
  let at = 0
  for (const char of label) {
    if (char === needle[at]) at += 1
    if (at === needle.length) return 1
  }
  return 0
}

/** The entries that match, the best first, each group's own order kept between equals. */
export function rankEntries<T extends PaletteEntry>(entries: readonly T[], query: string): T[] {
  return entries
    .map((entry, index) => ({ entry, index, score: entryScore(entry, query) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((item) => item.entry)
}

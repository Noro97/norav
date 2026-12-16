/**
 * How large one locale's baked copy may grow, in bytes, raw and gzipped: its shell, which
 * every page loads, and each page's own chunk (content-split.ts).
 *
 * Two readers, so the numbers live here once. The site's CI fails past them
 * (scripts/check-bundle-size.mjs, which measures every content chunk of the build), and
 * the CMS's publish dialog measures the next publication against them and refuses to
 * publish past them (cms/src/lib/content-budget.ts).
 *
 * This file is plain enough for Node to load as it is: the bundle check runs as
 * `node scripts/check-bundle-size.mjs` and imports it directly.
 *
 * Every locale has the same budget, since a page loads only its own language's
 * snapshot. Version 32 was 43.0 KB raw and 14.1 KB gzip in English, under a
 * limit of 64 and 20. Russian (S12) is the larger: Cyrillic takes two bytes a
 * letter in UTF-8, and version 34 was 70.2 KB raw and 22.7 KB gzip in Russian,
 * 54.8 and 18.7 in English. The limit rose to 76 and 25, the same headroom as
 * before. Past it, a post's body should load with its page rather than with
 * every page.
 *
 * Raised to 92 KB raw and 28.5 KB gzip on 2026-12-14 (S33): the owner asked for
 * fuller pages, and version 47 adds 17 sections in both languages. Russian is
 * 86.1 KB raw and 26.0 KB gzip, English 67.0 and 21.5; the limit keeps about the
 * same headroom again.
 *
 * Raised to 116 KB raw and 34 KB gzip on 2026-12-14 (0061): the owner asked for
 * a fourth case study and screens for every case, in desktop and phone pairs.
 * Russian is 105.2 KB raw and 30.3 KB gzip. The extra room is for the CRM shots
 * and the Proof App footage still to come; past this, the pages' copy should
 * load per page rather than all in one snapshot.
 *
 * Split on 2026-12-16: a page loads its language's shell and its own page, not one
 * snapshot of every page, which the fifth case study would have taken past 116 KB in
 * Russian. Version 57 in Russian is a 40.8 KB shell (14.5 KB gzip), with a summary of
 * each page, and its largest page is /ru/work/yerkir, 12.3 KB (4.1 KB gzip); `/ru` loads
 * 47.6 KB where it loaded 107.0. The shell keeps about the old headroom and room for a
 * page's summary or two; past it, a post's body should load with its post rather than
 * in the shell. A page has room for a case study half as long again as Yerkir's.
 */
export const CONTENT_BUDGET = {
  shell: { raw: 48_000, gzip: 17_000 },
  page: { raw: 20_000, gzip: 7_000 },
}

/** A budget's two measures, in bytes. */
export interface ContentLimit {
  raw: number
  gzip: number
}

/** The share of the budget past which the publish dialog warns. */
export const CONTENT_BUDGET_WARNING = 0.9

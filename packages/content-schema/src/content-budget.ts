/**
 * How large one locale's baked snapshot may grow, in bytes, raw and gzipped.
 *
 * Two readers, so the number lives here once. The site's CI fails past it
 * (scripts/check-bundle-size.mjs, which measures the snapshot chunk a page
 * preloads), and the CMS's publish dialog measures the next publication against
 * it and refuses to publish past it (cms/src/lib/content-budget.ts).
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
 */
export const CONTENT_BUDGET = { raw: 116_000, gzip: 34_000 }

/** The share of the budget past which the publish dialog warns. */
export const CONTENT_BUDGET_WARNING = 0.9

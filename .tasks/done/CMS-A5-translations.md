# CMS A5: Russian as a workflow

**Status:** 2026-12-14. PR open without `merge-when-green`: it needs migration 0062 on production first.

**Changed.**
- A Translations screen (nav, with a count of what needs work): pages with their sections and search listings, collection rows, posts and the profile down the side, RU across the top. Each cell is missing, behind EN (with what EN changed since the last review, named by the editor's labels) or ready. "Needs work" is the default filter. A cell opens its item beside EN.
- Side by side in the section editor, the row drawer, posts, the profile and page settings' search listing: EN read-only with the words changed since the review marked, RU editable, Copy from EN per field and for all (with Undo), Mark as reviewed. A field with `localized: false` shows once. A post's body reads as its paragraphs.
- Status: saving EN with new words puts RU behind; saving RU makes it ready, unless it was behind or copied, which stays behind until reviewed (A3 had "stale until edited"). An EN and RU saved together are measured against the RU's status before the save. Mark as reviewed records what EN said, which is how the changes are listed.
- Migration 0062: `translation_reviews` (status and the EN reviewed against, for posts, search listings and settings; sections and rows keep theirs on their rows, plus the reviewed source here) and `setting_translations` (the profile's RU, each with its own version). Backfilled from what's there.
- The profile in Russian: the words a reader sees are localized (name, headline, job title, thesis, city, country, how you work, experience, availability, education, languages, a role's title, dates and arrangement and its approved claims, a project's summary, a skill group's name). Email, links, the country code, the time zone, topics, companies, project names and skill lists stay EN. Publish lays RU over EN field by field, so version 47 and every older one stay valid and anything empty reads in English.
- Posts: a locale switch and side by side. The site already published an RU post with its own title and fell back to EN; its tests cover `/ru/writing`, the post pages, prerender and the sitemap, so `src/` is untouched.
- B1's drift warnings in the publish dialog link to the Translations screen (small additive edits to Track B's `publish.ts`, `publish-copy.ts` and `PublishChecks.tsx`). A trashed or purged item's reviews go with it.

**Checked.**
- CMS: typecheck, 629 tests (76 files, including 20 route tests for translations on PGlite), build. db: 422 checks, 0062 rehearsed on a fresh embedded database. Site (unchanged since): tsc, lint, 1515 tests, build with `VITE_CMS_URL`, size, chunks.
- On `dev:local` (port 3301, another worktree held 3300) with a local account: matrix, section, row drawer, post, profile and search listing beside EN at 1440, matrix, section and post at 375; an EN edit shown behind with its changes, Mark as reviewed clearing it, an empty console. Stills are in the shared notes folder under `a5-screenshots`.
- Reviews: security and general (no critical or high), React (one high, fixed). Fixed from them: a lock for a setting's RU save, `Object.hasOwn` for keys, copied text not stamped reviewed, a section's RU going behind only when EN's words change, EN and RU in one save, a page's save in one transaction, review fetch races, double clicks, profile focus, screen-reader names for the diff and the cells.

**Left.**
- Production: apply 0062 after 0061 and version 48 (the hub's), then merge. The CMS reads both new tables, so merging first breaks it.
- From the reviews, not done: Mark as reviewed doesn't check which EN the reviewer saw (two editors at once); restoring a version leaves the reviews as they were; the profile's RU rows follow EN by position, so reordering EN rows misaligns them until reviewed; the nav count loads every section's content.

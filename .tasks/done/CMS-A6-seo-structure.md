# CMS A6: search, redirects, navigation and page structure

**Status:** 2026-12-15. Migration 0063 is on production (63 migrations, still version 48). PR open with `merge-when-green`.

**Changed.**
- Page settings: a search result preview cut by pixel width (canvas measure, 600 px title, 920 px description), counters and errors against 70 and 200 characters, and a link preview with the share image, the card the site will draw or `/og.png` on the home page. Both show the fallback the site applies: the listing, then EN's, then the first section's words, then the profile's. The site's `resolveSeo` now falls back for an empty string too, as the preview does.
- Per page: a canonical override (a site path or https; the page's own path stores as none), "ask search engines not to list it" and "include in the sitemap". The prerender writes the canonical without alternates and `noindex`. The sitemap leaves out a page that is noindexed, canonical elsewhere or unticked. Snapshot fields appear only when set, so old content hashes as before.
- Redirects: the `redirects` table, a Redirects screen with add, edit and delete, and vercel.json's 11 listed read-only. It refuses a "from" that a page, a post, vercel.json or a server path answers, a "to" that leads nowhere or to another redirect, and loops. A new redirect whose "from" others lead to takes them along. One that stops checking out is listed with why and left out of the publish, not refusing it. Publish writes them per language (`/ru` prefix for site pages). Prerender writes a stub at each "from" (canonical, noindex, meta refresh, `location.replace`), and the 404 route follows one inside the app.
- Renaming a published page offers "Send /old on to /new", on by default. Menu items, redirects and canonicals follow the rename, under the redirects' lock, and an editor's own redirect from the old address is kept.
- Navigation rows get "Listed in": the top menu and the footer, the top only, or the footer only. 0063 backfills it from `footerOnly`, and the site reads it with today's behaviour as the default.
- Pages: Duplicate (a draft with every section, translation and review; not the canonical), New page from a template (blank, case study, landing; placeholder sections, no copy, a draft), and Move to Trash with the sections, restorable from A3's Trash. Delete for good keeps the guards: refused while sections are left, menu items to the Trash only when confirmed. The front page and `site` can't be trashed.
- A page-only publish carries the drafts' redirects, and restoring a version brings back the search fields. The pages list truncates a long address instead of scrolling sideways (this predates A6; `-copy` addresses made it likely).

**Checked.**
- CMS: typecheck, 675 tests (79 files; 21 route tests for A6 on PGlite), lint, build. db: 437 checks. Site: tsc, lint, 1560 tests (`share-crop` timed out once under the parallel build and passes alone), build with `VITE_CMS_URL`, size (481 bytes of entry gzip left), chunks, prerender (28 routes, 0 problems).
- On `dev:local` at 1440 and 375: page settings EN and RU, the Redirects screen with a refused add and a redirect with a problem, Trash with a page, New page with templates, Duplicate, the navigation row. Each flow was run once. Stills are in the shared notes folder under `a6-screenshots`. `site-built`: `/` at 1440, `/ru/work` and the 404 at 375, header and footer as before.
- Reviews: security (no critical or high) and general (one high: both previews measured in the description's font, fixed). Also fixed from them: rename races answer 409, rename loops and an editor's redirect, sections of a trashed page refused by id, chains made by a new redirect, a page-only publish dropping redirects, restore dropping the search fields.
- Production by the runbook: backup `-12-14-a6`, rehearsal on a private Postgres, then 0063 from this branch. The rehearsal and production dry runs matched with checksum 7dc7de68…: 10 changes, `placement` on the 5 published menu items in both languages, rendering the same. No release.

**Left.**
- The next publish shows those 10 navigation changes. They change nothing a reader sees.
- noindex is written by the prerender only, so it takes a deploy, as a canonical does.
- Track A is done. B5 is Track B's last stage, so Milestone 5 stays open.

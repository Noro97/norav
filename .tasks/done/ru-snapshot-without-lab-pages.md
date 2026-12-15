# The Russian snapshot leaves out the Lab's pages (2026-12-15)

**What changed.**
- `cms/src/lib/served-pages.ts`: a translation's snapshot carries no page whose address in it is one of `vercel.json`'s own redirects. It reads `isRedirectedByServer` in `packages/content-schema`, the rule the prerender, the sitemap and the 404 map already use, kept equal to `vercel.json` by `src/__tests__/vercel-redirects.test.ts`. Today that drops `lab` and the 13 `lab/<id>` pages from Russian (`/ru/lab` and `/ru/lab/(.*)` redirect to `/lab/`). The `lab` rows stay, for the footer's teaser.
- English, the source, keeps every page: copying a version back, publishing some pages and scheduled posts read `locales.en.pages` as the version's list of pages. `site` stays in every language, though `/site` redirects.
- The one-page publish agrees with the full one: a card on a Russian page pointing at a Lab page isn't "left off the site", and a redirect to an address `vercel.json` redirects is kept.
- `diffPublications` compares `locales.<lang>.pages` by slug, so the release dry run shows a page added or taken off as one line. Version 53's showed 736 changes for three pages and three rows in each language; this one's shows 14 for 14 pages. Every other list stays by position, where order is content.

**Checked.**
- On a copy of production's content (`pull:production`, read-only, into this worktree's embedded database), the dry run against version 53: 14 changes, `locales.ru.pages[lab]` and `[lab/<id>]` leaving, checksum 3dccb4ab…. English 0 changes; Russian equals version 53's minus those 14 pages. Russian: 113,157 → 106,759 bytes raw, about 2.3 KB less gzip.
- `npm --prefix cms test` (687), `npm --prefix cms run typecheck`. The new tests fail with the filter taken out.
- Site, on the committed version 53: `tsc`, lint, 1627 tests, the build, `size:check` (built with `VITE_CMS_URL`, as Vercel does), `chunks:check`. Another project's processes held the load average at 60–110, and two CPU-bound tests (`share-crop`, a hydration test) passed only alone or with a longer timeout.
- Site, on that local version 54 baked in and put back afterwards: the build, `prerender:check` (42 routes), `chunks:check`, 1627 tests. `size:check` reads Russian at 106.7 KB raw and 31.3 KB gzip, down from 113.1 and 33.5: 2,738 bytes of gzip left of 34,000, where there were 512. English didn't move.
- `site-built` on version 54 at 1440 and 375 px: `/ru`, `/ru/about`, `/ru/work`, `/ru/nope` and `/lab/`. The Russian footer draws the Lab teaser, the menu lists Lab, and both lead to `/lab/`, which loads in English with 13 cards. The Russian 404 map names no Lab page. Nothing wider than the window.

**Left.**
- Production still serves version 53. The next release carries this, through the runbook. It needs no migration and doesn't need to wait for a content change.
- The admin's publish dialog keys pages by slug but not by language, so on that one release it would list the 14 pages as "removed" without saying Russian. The runbook's dry run says `locales.ru.pages`. After it, neither side has them, so nothing shows.
- Seen in passing, not from this change: a load that crosses languages (the language switch, or the Russian footer's Lab link) logs `InvalidStateError: Transition was aborted because of invalid state. Page already revealed` in the app's browser, from the cross-document `@view-transition` in `src/index.css`. It happens on `/ru/work` → `/work` too.
- The publish dialog's translation warnings still count the Lab pages' Russian, which no reader sees: 28 of the 60 on production's drafts. `isServedIn` could leave them out there, and likely on the Translations screen too.
- A copy-back of a version writes no Russian for sections of a page the Russian snapshot doesn't carry, English standing in, as that version had it. The text it replaces is kept as a revision.

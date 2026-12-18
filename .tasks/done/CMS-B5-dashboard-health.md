# CMS B5: the dashboard and content health

**Status:** 2026-12-18. The last stage of Milestone 5.

**Changed.**
- The admin opens on a dashboard (`components/admin/DashboardScreen.tsx`), and Pages is second in the nav.
  - It shows the changed places with links, the last publish and its note, the live site's status, the next scheduled publish, the last ten audit entries, and quick actions.
  - ⌘K also finds Dashboard, Translations and "New post".
- `GET /api/admin/dashboard` builds it in one request (`lib/dashboard.ts`). A part that fails is null and says so on the screen, and the rest still shows.
- The checks are in `lib/health.ts`. Each item opens the field that fixes it, in its language:
  - broken links, images without alt text, translations, search titles and descriptions, share images;
  - sections hidden for over 30 days, unused files, files a week from leaving the trash, quiet failures.
  - Share images are a check of their own, since the site draws a card for a page without one.
- The content budget is a chart over the last ten versions, with a table under it.
- Version order: `live-status.ts` and `publish-pages.ts` sorted `version::text`, so version 9 counted as newer than 63. Publishing one page would have been built on version 9. Both now sort by number, each with a test that failed before.

**Checked.**
- CMS typecheck, tests and build. Each health check has a test on PGlite.
- On `dev:local` with a copy of production's content (36 pages, 92 sections, 63 versions): the request takes 54 to 75 ms, 160 ms the first time, and the whole screen is in about a second after a reload.
- The security, React and code reviews found nothing blocking. Fixed from them: focus lost after "Show more" and "Try again", problems in the activity list marked by colour alone, Publish held back by stale data, menu items whose page is ignored, pages that show nothing, and the public health route naming its fields one by one.
- At 1440, 1000 and 375 px with an empty console. Links to a section's field, a picture, a page's share image and the quick actions land with the focus where it should be.

**Production.** No migration and no publish. Merging deploys it.

**Left.**
- Two sections name `/work/proof`, which is in the trash: tile 5 of the grid on `/about`, a live 404, and row 2 of the list on `/work`, which the site skips. The owner asked to remove both. Migration 0076 takes the tile's link, keeping its words, and the row. On a copy of production at version 63 the dry run shows those changes only, 8 in each language.
- Done: 0076 released as version 64 on 2026-12-18 by the runbook. The rehearsal and production dry runs matched (16 changes, checksum f112d2d0…), and the snapshot PR bakes it in.
- The dashboard on `cms.norav.dev` waits for the owner's sign-in, since sessions don't sign in to production.

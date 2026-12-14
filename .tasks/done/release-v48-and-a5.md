# Version 48 and A5 on production (2026-12-14)

**What changed.**
- Version 48, "Yerkir case and the screens", is live, released by the runbook at 18:53 UTC once the deploy of 09310c4 (#235 and #236) had succeeded. Migration 0061 went on first.
- Migration 0062 (A5's `setting_translations` and `translation_reviews`) is on production, applied from #237's branch, and #237 merged after it. Production has 62 migrations.
- This PR bakes version 48 into `src/content/snapshot.{en,ru}.json` and adds `/work/yerkir` and `/ru/work/yerkir` to the sitemap. Until it deploys, the live build has version 47 baked, so `/work/yerkir` answers 404 and draws the page from the runtime content.

**Checked.**
- A fresh backup, restored into a private Postgres. 0061 applied there, and the dry run showed 464 changes against version 47, as the earlier rehearsal did: the new page, the case lists, the screens on norav and Nova Prism, the profile role, the experience row and the About FAQ.
- The production dry run matched the rehearsal line for line with the UUIDs masked. Its checksum, 42cf9cda…, is the one released.
- 0062 on the same copy: 62 migrations, seed rows for 65 sections, 22 rows and 16 search listings. #237's code and main's gave the same 464 changes and the same checksum there, so A5 changes nothing that publishes.
- `/api/health` after each step, and both Vercel deploys of #237's merge: success.
- On norav.dev in English, before this PR (version 48 drawn over the version 47 build), at 1440 px and at 375 px by emulation: `/work/yerkir`, `/work`, `/`, `/about`, `/work/norav` and `/work/nova-prism`. None overflows sideways, no image is broken, and the consoles are empty except `/work/yerkir`'s own 404. DevTools lists "Lazy-loaded images should have explicit dimensions" as an issue on the three case pages.
- tsc, lint, the site's tests (1515), build, size and chunks on this branch.

**Left.**
- Signing in to the CMS admin is the owner's, so nobody has seen the Translations screen on production yet.
- Once this PR deploys, `/work/yerkir` should answer 200 with an empty console.

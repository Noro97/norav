# Version 62: About's portrait card goes live (2026-12-16)

**What changed.**
- norav#271 (567efeb) merged at 20:28:50 UTC with the owner's yes. Before it merged, two CI failures were fixed within the budgets:
  - The card's stylesheet no longer blocks the first paint: a blocking link put `/about`'s LCP at 907 ms.
  - Its keyboard close listens for `focusout`: Tailwind had taken `blur` for a utility and added 16 bytes to every page's head.
- Migration 0074 points About at `portrait-normal-v1.webp`. Version 62 went out by the runbook at 20:31:22 UTC, checksum c29949da…. The rehearsal on a copy and the production dry run gave the same 2 changes and the same checksum.
- Versions 60 and 61 (19:03 and 19:06 UTC) were the owner's own CMS publishes. They unpublished `/work/proof`, About's FAQ and Proof's row on the home page's work list. The owner confirmed it was intended.
- This PR bakes version 62 into the committed snapshots. The tests that used Proof as their published case study now use Yerkir. The demo-heading test uses `/demos/merchforge` in English. Lighthouse no longer measures `/work/proof`, and the sitemap drops it.

**Checked.**
- Live `/about` and `/ru/about` at 1440 and 375 px:
  - the new photo is in place;
  - hover, hold, Enter and Escape work;
  - the second photo loads after `load`, 1.0–1.7 s in;
  - the console is empty and CLS is 0.
- The site's tests (1680), the build, `size:check`, `chunks:check` and `prerender:check` (43 routes).

**Left.**
- `content-version.json` should read 62 once this PR deploys.
- Proof's code (its block and the judging-queue diagram) stays, unplaced, as the rules keep blocks.

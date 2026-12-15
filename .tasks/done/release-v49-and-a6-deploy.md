# A6 deployed and version 49 on production (2026-12-15)

**What changed.**
- #240 merged as f7dce46. "Vercel – norav" and "Vercel – norav-cms" both succeeded on it, so A6 (#239) is live, a day after the daily limit refused its deploy. The case studies' measured screens set `aspect-ratio: W / H` without `auto`: Chrome counts a lazy image as sized only when its CSS fixes the ratio, and Tailwind's `height: auto` sets the `width` and `height` attributes aside. The Issues panel's "Lazy-loaded images should have explicit dimensions" is gone from `/work/norav`, `/work/nova-prism` and `/work/yerkir`.
- Migration 0064 gives the axiom row of the `lab` collection the card line the owner approved on 2026-12-15, in English. Russian keeps its words and is marked behind English, so the Translations screen lists it. It went on production from this branch before the merge (64 migrations).
- Version 49, "axiom card line and menu placement", released by the runbook at 08:39 UTC: the axiom line and A6's 10 `placement` changes. This PR bakes it into `src/content/snapshot.{en,ru}.json`.

**Checked.**
- Backup `norav-content-2026-12-15-v49.dump`, restored into a private Postgres on 55440. Without 0064 the dry run gave A6's 10 changes and checksum 7dc7de68…, as the A6 session's did. With 0064 it gave 11 changes, the axiom line in English and the 10 placements, and checksum dd739208….
- The production dry run matched the rehearsal line for line, with the same checksum. dd739208… is the one released. `/api/health`: 64 migrations, version 49.
- On norav.dev in English, at 1440 px and at 375 px by emulation: `/` and `/work` draw, nothing overflows sideways, no image is broken, and the consoles are empty. The top menu lists Work, About and Contact, and the footer adds Writing and Lab.
- tsc, lint, the site's tests, build, size and chunks; the schema tests.

**Left.**
- No page of the site draws the `lab` rows: the footer's Lab card shows the teaser's own words, and the card grid has been placed nowhere since 0051. The rows are the approved text the Lab's catalog copies.
- The axiom line in Russian is the owner's to write.
- The `lab` collection differs from creative-lab's catalog on legal's and camera's lines, and has no qr-tree row. The hub is asking the owner, for a later version with globe's line.

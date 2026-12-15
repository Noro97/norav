# The Lab's pages are pages of the site (2026-12-15)

The owner's bug: norav.dev/lab had another header and footer and wasn't in the CMS page tree, because vercel.json handed `/lab` to the Lab's own deploy. His call (G7): the site draws `/lab` and `/lab/<exhibit>` itself, and each exhibit runs in a frame from the Lab deploy in an embed mode without the Lab's chrome. D7 in `docs/plan/README.md` and "How it is built" and "The embed contract" in `docs/plan/lab.md` say so now.

**What changed.**
- Lab side: Noro97/creative-lab#19 adds the embed mode (`?embed=1`: no header or footer, `ready` and `back` messages to the parent).
- Two new blocks, `lab_index` (the grid from the `lab` collection, in Projects, WebGL and Games) and `lab_exhibit` (the site's heading, the stage with the frame, a poster until the exhibit says `ready`, Full screen). Both lazy; the rest of the site loads none of it. `lab` rows get an optional `group`.
- Migration 0067 adds the `lab` page with a `lab_index` section and, for each visible `lab` row, a page `lab/<id>` with a `lab_exhibit` section, and moves the rows' links from `/lab/#<id>` to `/lab/<id>`. English only: `/ru/lab` stays a redirect to `/lab/`, so the prerender, the sitemap and the head leave out the Russian copies, and the language switch on a Lab page leads to `/ru`.
- vercel.json rewrites only `/lab/embed`, `/lab/assets/` and `/lab/posters/` to the Lab, plus `/lab` and `/lab/(.*)` until the snapshot with the Lab's pages is baked; a test fails once it is, so that PR drops them.
- The cards show the exhibits as the Lab builds them now. The site's posters were captured before the rebuilds (thermal, globe and avatar are different exhibits now, and the rest were reshot in the current design), so 0067 points nine rows at the Lab's own posters, copied as `-v2`. It also clears the three hover clips, which showed the old exhibits. qr-tree's poster was the Lab's already. `-v1` stays while version 51 is live.
- Full screen covers the window when the browser refuses or ignores the request, over the site's header.
- The footer's Lab card stays off the Lab's own pages.

**Checked.**
- Rehearsal, run again after the posters: production's backup restored into a private Postgres, 0067 applied, a dry run (404 changes, no validation problems) and a release there as version 52. `/lab` with it at 1440 and 375 px shows the new posters. With v52 baked: `/lab`, `/lab/globe`, `/lab/avatar` (microphone allowed in the frame), `/lab/legal` with the exhibit's own back arrow and Full screen, at 1440 and 375 px, consoles empty, no sideways scroll; the frame shows the Lab without its header and footer.
- On v51 (what the branch ships): see the PR for the check run.

**Left.**
- The owner's yes on the new words (G3), then: merge creative-lab#19, merge this PR, the three deploys, the runbook for 0067 and version 52, and a PR that bakes 52 and drops the transitional rewrites.
- The Translations screen will list the Lab pages' Russian as missing.
- The Russian snapshot carries the English Lab pages: content headroom for `ru` falls to about 1.4 KB gzip. The publish could leave out pages a locale redirects.
- The Lab's own deploy still has its copies of the site's header and footer; once the site draws the Lab, it could redirect to norav.dev.
- New hover clips, if wanted, are recorded from the current exhibits. The `-v1` posters and clips can go once no published version names them.

# Version 57: Arcade and Cyber City join the Lab, 2048 and bomber leave (2026-12-16)

**What changed.**
- creative-lab#30 (Arcade, cbf6720) and #31 (Cyber City, 927b738) merged on 2026-12-16 with the owner's yes on their copy, and the Lab's deploys succeeded. The Lab's public list has 14, and the plan's list is done.
- norav#258 merged as 753c622, and both Vercel deploys succeeded. It brought:
  - migration 0071: a `lab` row and a `lab/<id>` page for each, under Games, Arcade at 8500 (between 2048's 8000 and bomber's 9000) and Cyber City at 9500. Names and lines are the catalog's `title` and `description` on the Lab's main, byte for byte, English only. The `lab/2048` and `lab/bomber` pages and their rows went to the CMS Trash, one version on;
  - both posters from the Lab's main as `-v1`. Arcade's is the re-shot Blast Haulers scene;
  - `docs/plan/lab.md` with 14 public. Neither frame asks for anything in its `allow`.
- The runbook:
  - a backup, `2026-12-16-v57`;
  - a rehearsal: 28 changes against version 56, two English pages off and two on, and rows 12–13 of the `lab` list in both languages (Russian shows the English copy, as for Black Hole);
  - 0071 migrated on production (71 migrations);
  - production's dry run equal to the rehearsal, UUIDs masked;
  - version 57 released at 09:53:59 UTC, checksum a389e3a5…
- This PR bakes version 57 and adds `/lab/2048` and `/lab/bomber` → `/lab/arcade` to `vercel.json` and `FIXED_REDIRECTS`. They wait for the bake so that version 56's cards never led to a page that wasn't there yet.

**Checked.** Before #258: `tsc`, lint, 1629 tests, the build, `size:check`, `chunks:check`, `npm --prefix db test` (499). For this PR, see the PR. Live, after this PR's deploy, see the PR.

**Left.** The `-v1`/`-v2` posters of 2048 and bomber stay in `public/assets/lab` while published versions name them.

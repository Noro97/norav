# Version 55: tactile-glitch and web3 leave, and the Lab has no WebGL group (2026-12-15)

**What changed.** The owner narrowed the Lab on 2026-12-15 (creative-lab#23): only work whose goal can be justified enters, Tactile Type and Shader Carousel don't, and the WebGL group goes.
- norav#254 merged as 0125124, and both Vercel deploys succeeded. It brought:
  - migration 0069: `lab/tactile-glitch` and the tactile-glitch and web3 rows to the Trash, the index without its WebGL heading, and any row still under WebGL filed as Projects (none on production);
  - a schema with two groups, which still reads the WebGL heading of versions 52–54;
  - a temporary redirect, `/lab/tactile-glitch` → `/lab/`, since the package stays in the Lab repo;
  - `docs/plan/lab.md`: the acceptance rule, the two groups, the public list of 12 and the build order.
- The runbook:
  - a backup, `-v55`;
  - a rehearsal: 92 changes against version 54. The index loses WebGL, the tactile-glitch page goes, and the `lab` list shifts by one from its sixth row in both languages;
  - 0069 migrated on production (69 migrations);
  - production's dry run equal to the rehearsal, checksum included;
  - version 55 released at 18:17:23 UTC, checksum bec71bca…
- creative-lab#25 merged as 98cabfc once the site no longer framed either exhibit. The public list has 12; both entries moved to `DEV_ENTRIES`, without posters, because left in `PUBLIC_ENTRIES` their scene stylesheets reached the public build and `check:lab` failed.

**Checked.** `tsc`, lint, the site's tests, the build, `size:check`, `chunks:check`, `npm --prefix db test` (483), and the CMS's typecheck and tests (693). `site-built` `/lab` at 1440 and 375 px with version 54 baked: 12 cards under Projects and Games, console empty. Live, after this PR's deploy, see the PR.

**Left.** The `-v1`/`-v2` posters of tactile-glitch and web3 stay in `public/assets/lab` while published versions name them. Next on the site: pages and rows for Black Hole and Organic Pattern, then Arcade with redirects from `/lab/2048` and `/lab/bomber`.

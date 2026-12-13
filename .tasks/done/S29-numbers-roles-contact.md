# S29: Numbers, roles and contact

**Status:** done, 2026-12-13. PR #209 merged as 5048229; migration 0053 and version 45 are on production
**Origin:** `docs/plan/prompts/S29-numbers-roles-contact.md`, Milestone 4 (`docs/plan/milestone-4.md`), D4, D5 (comp B, and comp A's four numbers as one sentence), D11, D22, D23
**Branch:** `claude/sharp-mendel-1ea1f9`, from `main` at c30cf1c (#207 merged, version 44, 52 migrations)

## What's being done

1. **Three roles.** `experience` gains an optional `limit` setting, no default, so every role shows until a migration sets it. Publish passes settings through, so the site reads it with a fallback: a positive integer, else every role. Tests first.
2. **The numbers, roles and contact in comp B's system.**
   - The numbers as comp A's claims, one line each, in comp B's faces: the number, what it counts, its source beside it. Each still links to its proof (S19).
   - The home page's roles (the compact list) as comp B's three columns: the company large, the role, the period, the line. No axis, no eyebrow. "Full experience" links to `/about` in the page's language: today the Russian home page's link goes to English `/about`, because the link is a setting and settings skip the language prefix.
   - Contact as comp B's coral field, the ground's colour for words, the focus ring in that colour.
3. **The demos leave the home page.** `work_index` gains an optional `linkLabel` and `linkHref`, a line under the list that links elsewhere, as `experience` has. Migration 0053 soft-deletes the home page's `demos` list, gives the home page's case-study list the line to `/work`, sets the home page's `experience` to three roles, and moves the numbers below the case studies, the order `milestone-4.md` gives. `/work`'s two lists stay as they are.
4. **Copy review** of the line, in English and Russian, on the finished pages (D23).
5. **Check, PR, merge, migration, publish.**

## How it's verified

- Tests first: the schema's new fields, the site's choice of roles and its fallback, the line under a work list, the localized link, the migration (with `/work`'s lists unchanged).
- `tsc`, lint, the site's, CMS's and schema tests, the build, `size:check`, `chunks:check`, `prerender:check`.
- A build on a snapshot copy with 0053's effect: screenshots at 1920, 1440, 1024, 768, 640, 375 and 320 px in both languages, no sideways scroll, an empty console, focus visible on the coral field.
- `motion:check` on `/` and `/ru/`, plain and `--hold-ms 3000`; Lighthouse mobile median of 3 before and after; `measure:live` after the deploy.

## Log

- **Before.** `main` at c30cf1c with version 43 baked (PR #208, version 44's snapshot, was merging when this started). The branch was moved up to 45a5de6 once it merged.
- **Built, tests first.** Red then green each time: the schema's `limit` and the line's two fields (18 failing first), the site's three roles and its fallback for `undefined`, `'3'`, `0`, `-2` and `2.5`, the Russian "Весь опыт" link to `/ru/about` (it went to English `/about`: `curl norav.dev/ru/` showed `href="/about"`), the line under both renderers of a work list, and 0053 (7 failing against an empty file). Later, from the reviews, the shared link rule (7 failing first).
- **Seen on the finished pages.** A copy of the site with 0053's effect applied to the baked snapshots, built alone, at 1440, 1024, 768, 375 and 320 px, `/`, `/ru/`, `/contact` and `/ru/contact`: no sideways scroll, and only the two errors a localhost origin always gets (the CMS manifest's CORS). Order after: hero, case studies, the line, the claims, the roles, contact. Keyboard focus inside the coral field is a 2 px ring in the ground's colour, offset 3 px.
- **Two builds at once broke hydration.** The scratch copies share `node_modules` by a symlink, so two builds wrote `node_modules/.cache/prerender` at once, and one copy's prerendered HTML met the other's bundle: React #418. Built alone, it's gone.
- **The clock outgrew its box.** The React review asked whether the clock's line could wrap once it fills in. Measured in Chrome with the time zone overridden (St John's, Los Angeles, Kolkata) at nine widths: in mono, the whole line wrapped in the half-width column at 1024–1280 px, and the Russian half-hour comparison wrapped below 375 px, a shift on `/contact`, where the field is the first screen. The comparison now has its own line at every width, in the text face, in a box two lines tall from the start: 62 of 62 cases fit.
- **Reviews.** Code: approve, nothing serious; the one medium is that clearing only the English line leaves the Russian one, since Russian words win in the merge, so the link's help says clearing it takes the line away in both. React: no critical or high; the eyebrow the field no longer draws left a form field that did nothing (removed from the form, kept in the schema so saved content stays valid), the clock above, and missing tests for the heading level, the CV link and the profiles (added). Security: 0053 is scoped, idempotent and keeps editors' words; the roles' link, a setting publish doesn't check, took `javascript:` (as it did before S29), so both links now share one rule in `shared.ts`: a site path, a `#anchor` or https.
- **The line wrapped badly on a phone.** In Russian at 375 px the line takes two lines, and as a flex row its arrow sat at the far right edge. `ArrowLink` is inline now, the arrow after a no-break space, so it follows the last word.
- **Numbers, before (main at 45a5de6) and after (this branch), on the Mac.** Entry JS 103.7 KB gzip either way, 933 then 872 bytes left: the registry's new fields and help. CSS 16.6 KB gzip, 578 then 435 bytes left. Content unchanged at 6,067 bytes left. 55 lazy chunks within limits, 26 routes prerendered with no problems. Chunks, raw and gzip: `ExperienceTimeline` 3,989/1,612 to 5,030/1,905 (the columns are new), `ImpactStrip` 1,850/882 to 1,500/765, `ContactCTA` 4,410/1,935 to 4,059/1,909, and a new 0.4 KB gzip chunk for `ArrowLink`.
- **Lighthouse, mobile, median of 3**, main's build and the migrated copy, `cms.norav.dev` blocked. `/`: perf 100 both, LCP 753 then 778 ms, CLS 0, TBT 0. `/ru/`: 100, 790 then 787 ms, CLS 0.006 both. `/contact`: 100, 773 then 771 ms, CLS 0. Accessibility 100 everywhere. The LCP is still the hero's portrait or paragraph, above everything S29 touched.
- **motion:check** on the migrated copy, `/`, `/ru/`, `/contact`, `/ru/contact`, at 1440, 1024, 375 and 320 px, reduced motion off and on: 32 of 32 pass plain and 32 of 32 with `--hold-ms 3000`. The shifts are main's (0.0000 to 0.0006, the hero's text as its face arrives).
- **Copy review.** The owner said yes to the line as written, in both languages, on 2026-12-13 (G3, D23): «Four demos you can run in the browser» and «Четыре демо, которые работают прямо в браузере», the demos list's published title without its full stop.
- **Production.** A backup, `norav-content-2026-12-13-s29.dump` (a new name, so the owner's `norav-content-2026-12-13.dump` from S28 stays), restored into a local Postgres for the rehearsal. 0053 applied there, and the dry run read 130 changes, all on the home page in both languages: the blocks' new order (case studies, claims, roles, contact), the line's words in each language, `linkHref: /work`, `limit: 3`, and the demos list gone. `/work` untouched, and no "Russian may be behind". 0053 on production, then production's dry run: the same 130 lines and the same checksum, `1bd57bdfd109`. Released as version 45 at 18:58 UTC; `health` read 53 migrations and version 45.
- **After.** The snapshot PR from `claude/s29-snapshot` bakes version 45.


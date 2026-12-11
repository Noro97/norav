# S19: Evidence and time

**Status:** in progress, 2026-12-11.
**Origin:** `docs/plan/prompts/S19-evidence-and-time.md`, started by S18's after-deploy session (D24).
**Branch:** `claude/s19-evidence-and-time-73e2e5`, from `claude/s18-after-deploy` at 018bb25 (PR #182, open with `merge-when-green`), because the local `main` was behind.
**Production at the start:** 46 migrations, version 38, published 2026-12-08T18:12:04Z (`api/health`).

## What's being done

1. **Schema**, tests first.
   - `impact_strip` stats gain an optional `href`, `max(300)`, marked `localized: false` like the number: a URL is the same in every language, so it lives in the English row and Russian inherits it through `mergeLocale`.
   - `experience` entries gain optional `start` and `end` in `data`, the non-localized columns, as `YYYY-MM`. No defaults, so version 38's rows still parse.
2. **Impact strip.** A stat with an `href` is one link around its number, label and source, so the link's name says what it proves. The router's `<Link>` when `rendersHere` says the app draws the address, a plain `<a>` otherwise. On hover (fine pointer) or keyboard focus a rule draws down the stat's left edge, from the number to its source. Gentle and on a coarse pointer it appears without drawing. CSS only: no chunk, no JS.
3. **Time axis.** `src/content/career.ts`, pure and tested: month parsing, lanes, positions, year ticks. Present is the snapshot's `publishedAt`. The axis is decoration (`aria-hidden`); the ordered list below it stays the screen reader's list of roles with their periods. Horizontal from 768 px, vertical below, from one set of inline custom properties. The current role ends in a rust mark. A role without `start` is left off; with none, no axis, which is version 38.
4. **Stack to roles.** On `/about`, each tool in the stack that a role's `stack` names is a toggle button (`aria-pressed`). Choosing one writes `?tool=<name>` with `replace`, highlights the matching rows and bars, and dims the rest, with no transition under reduced motion. The choice is read only after hydration, because the prerendered page has no query. `useScrollToTopOnNavigate` scrolls only when the path changes, or a `replace` of the query would scroll to the top.
5. **Migration 0047**, data only: the four hrefs in the English row, and each role's `start` and `end` from `facts.md`.
6. **Check:** the `motion:check` procedure at 1440, 768, 375 and 320 px, reduced motion on and off, English and Russian. The code PR renders with version 38.
7. **Publish** through the runbook, then the snapshot PR.

## How it'll be verified

- Unit tests for the schema, `career.ts`, the three sections and the scroll hook.
- `tsc`, lint, tests, build, `size:check`, `chunks:check`, `prerender:check`, CMS and schema tests.
- `motion:check` plain and held, Lighthouse mobile on `/`, `/ru/`, `/about`, `/ru/about`.
- In the browser with a fixture snapshot that has the new fields, since version 38 has none: the axis at four widths in both languages, `?tool=` on load, the links' targets.

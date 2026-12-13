# S25: Tokens and type

**Status:** in progress, 2026-12-13
**Origin:** `docs/plan/prompts/S25-tokens-and-type.md`, Milestone 4 (`docs/plan/milestone-4.md`), D5 as S24 recorded it
**Branch:** `claude/s25-tokens-and-type-b05240`, from `main` at 5eb2ff3 (#199 merged)

## What's being done

Comp B, "Night portrait", becomes the design system: palette, faces, type scale and spacing in `packages/design-tokens`, the theme derivation in `packages/content-schema/src/theme.ts`, self-hosted Sofia Sans Extra Condensed and Sofia Sans with metric-matched fallback faces, the theme migration, and `docs/DESIGN_SYSTEM.md` rewritten. The dead kit rules go first.

## How it's verified

- Tests first for the tokens and the derivation, with the pick's three colours and today's.
- `tsc`, lint, the site's, CMS's and schema tests, the build, `size:check`, `chunks:check`, `prerender:check`.
- Every route under the new tokens with v40's colours (the state between the merge and the publish) and with the pick's, at 320, 375 and 1440 px, in both languages: contrast, image wells, diagrams, widgets, terminal.
- `motion:check`, plain and with each new face held 3 s, on every route at 320, 375 and 412 px.
- The migration's test block in `db/tests/schema.test.mjs`, the rehearsal on a copy, then production through the runbook.

## Log

- **Dead kit rules.** `about`, `brief`, `contact`, `field`, `palette` and `pricing` went, with the dead `.card` beside them, the phone override for `pricing` and every empty section comment. The kit stylesheet is its own lazy file, `KitFrame-*.css`, linked or inlined only on pages with a kit section: 4,954 bytes raw and 1,411 gzip before, 4,012 and 1,249 after. The entry stylesheet `size:check` reads didn't move, 110,772 bytes raw and 16,475 gzip, 525 bytes of gzip left. So the kit cut makes no room in the entry: the faces have to find it elsewhere.

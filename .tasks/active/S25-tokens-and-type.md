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
- **Tokens and the derivation.** Tests first: 12 failing in the tokens test and 12 in the theme test before the change, 143 passing across both packages after. On a dark ground the derivation now gives comp B's table from any three colours: ink `#F1EEE8`, secondary ink `#A7ABB8`, card `#111521`, raised `#171C2A`, hairlines 8 % and 6 % ink, and the label on the accent the better of white and the ground (`#0F131E` on coral, 6.55; white on 0038's green, 4.77). Fluid spacing and type are clamps; the per-tier values are the clamp at 375, 768 and 1280 px, and the `--typography-*` block went.
- **Weights.** `eslint.config.js` names four weights and refuses `font-bold` and `font-extrabold`, and the config-protection hook keeps sessions out of it. So the heaviest weight keeps the name `black` at 800, the Sofias' ExtraBold, and 700 is a token with no class. How a heading gets 700 is S26's to decide.
- **Faces.** The packages' own CSS would have pulled in Cyrillic-ext, Greek and Latin-ext, and Vite inlines the files under 4 KB as base64, so `src/styles/fonts.css` declares the four files by hand: Latin 40.5 KB and 40.4 KB, Cyrillic 25.3 KB and 25.6 KB, against 94.6 KB for the five Inter and Inter Tight Latin files they replace. The entry stylesheet went from 16,475 to 16,011 bytes gzip (989 left), and its raw size from 110,772 to 107.5 KB. The share cards keep Inter, because satori reads no woff2 or variable font.
- **The terminal** counts 22 npm dependencies now, in both languages.
- **Theme fallbacks.** The code fallbacks that named `#338316` and `#010123` (the meta theme colour, the share cards, the post covers, the map, two widgets) name comp B's now. Prerender always writes the published theme over them, so nothing changes before the publish.
- **Migration 0050** saves comp B's three colours in 0038's shape. Four checks in `db/tests/schema.test.mjs`: there was a palette to replace, the new one is comp B's, every other setting is untouched, a second run changes nothing, and a database with no live hero keeps its theme. 303 passing.

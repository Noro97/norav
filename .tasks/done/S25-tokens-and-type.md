# S25: Tokens and type

**Status:** done, 2026-12-13. PR #200 merged at ec8816a; 0050 on production, version 41 live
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
- **Measures in em.** The first held run moved `/` at 412 px by 0.042, and the Russian hero heading wrapped differently at every fallback size tried. The cause was `max-w-[Nch]`: `ch` is the width of the face's "0", and the fallback's is 14 % narrower for the display face at 800 and 8 % for the text face, so every measure shrank while a fallback stood in. Measures are em now, at the web face's ratio (60ch of Sofia Sans is `34.8em`), in eleven components and `.post-body`.
- **Fallback sizes, second pass.** A page that lays each route out in the web faces and again with only the fallbacks, at 320, 375 and 412 px, and compares every box, picked the sizes: Cyrillic text 96.2 % (was 98.8), Latin display at 800 80.2 % (was 78.7). Pages with a box that moves went from 16 to 10 of 78. The rest is one paragraph each whose last line lands on the other side of a wrap at any single size: the post heading and excerpt on `/writing/baked-content` at 320 and 375, one paragraph on three Russian case studies, and one on `/ru/demos/filtergraph` at 412.
- **Hydration.** The React review found `useThemeColor` rendering its fallback on the server, which has no document, while the browser read the published token, so hydration kept the fallback on the kit's accent. The prerender now hands the snapshot's tokens to `readToken` before each page (`setServerTokens`), with a test.
- **Reviews.** Security review of 0050: no findings above low. React review: the hydration fix above, and the map's and the modal's last old-palette fallbacks. Code review: the light theme's surfaces had moved with comp B's step, so a light ground keeps its old step (tested); the README named Inter; two ink-alpha figures were rounded wrong.
- **Held run, final.** `motion:check --hold sofia --hold-ms 3000` on the build with em measures and the second-pass sizes, all 26 routes at 320, 375 and 412 px, plain and reduced: 156 views, no failure. 144 move nothing but the nav (0.0003 at most). Twelve move by one heading or paragraph that wraps at a different word: `/writing/baked-content` at 320 and 375 (0.023, 0.015), `/ru/writing/baked-content` at 320 and 375 (0.021, 0.015), `/ru/work/proof` at 375 (0.016), `/ru/demos/filtergraph` at 412 (0.019). The English post's heading at 320 needs the display fallback at 79.6 % or less and `/` at 412 needs 80.0 % or more, so these stay. Before the em fix the same run moved `/` at 412 by 0.042. Plain at 1024 px, `/` moved 0.005 and `/about` 0.010, again one paragraph each.
- **Comp B's palette, locally.** Built with comp B's theme written into a copy's snapshots: Lighthouse accessibility 100 on `/`, `/ru/`, `/work/norav`, `/about` and `/work/proof`. Every section at 375 and 1440 px: the work index's wells were black (`tertiary-shade`), which read as holes on `#0F131E`, so they sit on `tertiary-card` now, a step below the schematics' nodes. The demo posters were recorded under the old navy and sit a shade purple on the new ground; the widgets' selected states and the FilterGraph tiles take the second colour, which becomes green.
- **Rehearsal.** Backup at version 40 with 49 migrations; restored into a private Postgres, 0050 applied, and the dry run read 78 changes, every one in `settings.theme`, 39 per language, checksum `fc45d5bb…a783`.
- **Devices without a narrow face.** CI's Lighthouse read CLS 0.055 on `/` and 0.096 on `/ru/` (`main`: 0.004 and 0), and `/about` fell to 0.94 performance. The filmstrip showed why: GitHub's Ubuntu runner has neither Arial Narrow nor Liberation Sans Narrow, so the hero's heading painted in a full-width system face, broke mid-word ("Масштабн / ые") and rewrapped when the face landed. Most Android phones and Windows without Office are the same. A second family, `Sofia Sans Extra Condensed Scaled Fallback`, takes Arial Bold, Liberation Sans Bold or Roboto Bold and scales it to the display face's line lengths: 66.2 % in Latin at 800 (the home page at 412 px needs 65.9 to 66.7) and 65.5 % in Cyrillic (63 to 66 all clean). Laid out alone, it matched the narrow face on all 26 routes at 320, 375 and 412 px. The entry stylesheet grew by 120 bytes of gzip, to 731 left.
- **Plain run, final build.** `motion:check` on all 26 routes at 1440, 1024, 375 and 320 px, with and without reduced motion: 208 views, no failure.
- **`/about`'s LCP.** On CI `/about` read 3.03 s and 0.94 performance (`main`: 2.86 s, 0.95 to 0.96). Every English page fetched the 25 KB Cyrillic Sofia Sans for one word, the footer's "Русский" (Inter's Cyrillic 400 was 8 KB), and the fonts competing with the photo took 148 KB against 120. That link is set in the local face on pages that aren't Russian: English pages fetch four font files again, 123 KB, and Russian pages are unchanged.
- **Publish.** Production at version 40 with 49 migrations, backed up. After the merge 0050 applied, and the production dry run matched the rehearsal line for line: 78 changes, all in `settings.theme`, checksum `fc45d5bb…a783`. Released as version 41 at 12:48 UTC; health and manifest read version 41 with that checksum, and the published theme is `#FF6A4D`, `#6FD08C`, `#0F131E` with `#0F131E` as the label on the accent. A build with the pulled snapshots paints `--color-ink:#f1eee8` and theme colour `#0F131E`, 26 routes and 0 prerender problems.

## Before and after

| | Before (`main` at 5eb2ff3) | After |
| --- | --- | --- |
| Faces | Inter, Inter Tight: five Latin files, 94.6 KB | Sofia Sans Extra Condensed, Sofia Sans: two Latin files, 80.9 KB, and two Cyrillic, 50.9 KB |
| Font transfer, English page | 120 KB | 123 KB |
| Entry CSS, `size:check` | 110.8 KB raw, 16,475 B gzip, 525 B left | 110.6 KB raw, 16.3 KB gzip, 704 B left |
| Entry JS | 103.1 KB gzip | 103.2 KB gzip, 1,412 B left |
| Lighthouse CI, LCP / CLS on `/` | 0.80 s / 0.004 | 0.81 s / 0.000 |
| on `/ru/` | 0.83 s / 0.000, 330 KB | 0.81 s / 0.000, 367 KB |
| on `/about` | 96, 2.86 s | 96, 2.85 s |
| `measure:live`, `/` and `/ru/` | 0.99 and 1.00 s (Milestone 3 closed) | 1.00 and 0.99 s |
| Held-font run, 156 views | (Inter Tight only, S23) | no failure; twelve views move one paragraph, at most 0.023 |
| Label on the accent | white on green, 4.77:1 | `#0F131E` on coral, 6.55:1 |

The full table is "Baseline, 2026-12-13, S25" in `.tasks/STATE.md`.

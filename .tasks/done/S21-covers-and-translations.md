# S21: Covers, one renderer, translations

**Status:** done, 2026-12-12. Code only; version 40 unchanged, nothing ran on production.
**Origin:** `docs/plan/prompts/S21-covers-and-translations.md`, started by S20's session (D24).
**Branch:** `claude/s21-covers-and-translations`, from `main` at fc700f2.
**Production at the start:** 48 migrations, version 40, published 2026-12-12T11:07:22Z (`api/health`).

## S20's leftover, done first

- `npm run measure:live` after version 40's snapshot deploy (PR #189), run by S20: `/` 0.98 s, `/ru/` 1.00 s, median of five runs, first byte 92 ms. Recorded in `STATE.md`.

## What was done

1. **Covers.** `src/content/post-cover.ts` turns a post's body and slug into an SVG, and gives the same SVG for the same input.
   - One band per `h2` section. The text before the first heading is the first band.
   - A band's length is its word count against the longest section's. Heading text doesn't count.
   - An `h3` breaks its band with a wider gap.
   - A band is a run of dashes. Their widths and three opacities come from mulberry32, seeded by the slug's FNV-1a hash.
   - A band that starts at a heading has an accent mark at its left, and each break has an accent dot in its gap.
   - Ink and accent come from the theme's tokens and fall back when they aren't hex colours.
   - A body with no words draws one short band, so there's never an empty box.

   Only `entry-server.tsx` calls it. `scripts/prerender.mjs` (`writeCovers`) writes the file to `/covers/writing/<slug>.<hash of the body>.svg`, or to `/covers/ru/…` for a post written in Russian. Each file is written once, never outside `dist`, and a failed write is logged without stopping the build. `postCoverOf` in `posts.ts` gives the page the path, its width and its height, and a cover uploaded in the CMS still wins.

   The post page shows the cover above the body, and `/writing` shows it under each card's title, lazily. Both use `alt=""`. The page reserves a 1200×300 box, and the card's CSS adds a 4:1 ratio for uploaded covers. The hashed name handles a post edited since the build: after the idle refresh it asks for a file that doesn't exist, and `onError` hides it. `prerender:check` fails if a page asks for a cover that isn't in `dist`; moving `dist/covers` away gave 4 problems.
2. **One renderer.** `scripts/share-cards.mjs` draws `public/og.png` with satori (`node scripts/share-cards.mjs`, which reads the palette from `snapshot.en.json`), and `generate-share-card.mjs` is gone. A post's card draws its cover above a two-line title, in place of the mark and description.
3. **The warning.** `cms/src/lib/translation-drift.ts` compares the live publication with the one a release would make.
   - It looks at every block, collection entry and page search listing, matched by id even when a block moved.
   - It reports each string where English changed and Russian, which had its own wording, didn't.
   - Some places never count:
     - Russian equal to English, because that is English standing in;
     - places where Russian changed too;
     - text that isn't a string;
     - a block or entry that is new or deleted;
     - a post shown in English under `/ru`.
   - `driftReport` formats the result, at most five places per block with long text cut short. It never throws.
   - `release` prints the report before the checksum in its dry run and before `publishDrafts` in a real run, then goes on.
   - The runbook's "Read the dry run" step says what the report means.
4. **Records.** `STATE.md`: focus, the sessions table, two tech-debt entries removed, and the `/writing` font-swap shift added. `RETRO.md`: two lessons and three tool notes.

## Verification

- **Unit tests:** site 1024, CMS 179 (14 of them the drift tests). They cover:
  - the cover: sections, word counts, band ratios, seeded rhythm, determinism, palette checks, a body with no words;
  - the cover path;
  - `routes()` giving post routes a cover;
  - the entry chunk not reaching `post-cover.ts`;
  - the shell card's tree and size;
  - a post card with its cover;
  - `writeCovers`: once per path, never outside `dist`, going on past a failed write;
  - hydration of the post in both languages and of `/writing`'s card, with the drawn cover;
  - `translationDrift` and `driftReport`, 14 cases.
- **`tsc`, lint, `size:check`, `chunks:check`, `prerender:check`** on a build with `VITE_CMS_URL=https://cms.norav.dev`.
  - Entry: 103.9 of 104.6 KB gzip, 698 bytes left. S20 left 917, so the cover's path, hash and image cost about 220 bytes.
  - 54 lazy chunks within their limits.
  - 26 routes, 0 problems.
- **CMS:** `typecheck`, `test` and `build` pass.
- **og.png, satori against Chrome, 1200×630:**
  - 24,002 pixels differ, 7,779 of them by more than 64 levels, all on glyph edges.
  - The ink box of each line is within 1 px. Mark: 80–188 × 72–115 in both. Name: 83–886 × 317–419 against 84–886 × 318–419. Headline: 81–1072 × 449–482 against 82–1072 × 449–481. Foot: 156–1118 × 533–556 against 156–1118 × 533–555.
  - Method: decode both PNGs with `zlib` (inflate the IDATs, undo each row's filter). In each line's band of rows, take the min and max x and y of pixels brighter than 300 summed over RGB.
- **Share cards:** every one of the 26 pages names a 1200×630 PNG that exists. `/` uses `/og.png`, `/ru/` uses `/og/ru/home.png`, and the post uses `/og/writing/baked-content.png`, which draws the cover over the title.
- **`release` on a scratch embedded database:**
  - `seed`, `import`, then `release` gave version 1.
  - One English title of `work/logistics` was changed.
  - `--dry-run` printed the warning (`title: "Keeping 500 live markers at 60 FPS" -> "…, changed"; still "500 живых маркеров на стабильных 60 FPS"`), then the diff and the checksum.
  - The real `release` printed it and published version 2, exit 0. The next dry run was silent.
- **Chrome, system, headless:**
  - `/writing`, the post and their `/ru/` versions at 1440, 375 and 320 px.
  - Empty console, no sideways scroll.
  - Cover sizes on the post: 1280×322, 327×83 and 272×70. On the card: 760×192, 271×69 and 216×56.
- **`motion:check`** on `/writing/`, `/writing/baked-content/` and `/ru/writing/baked-content/`, four widths, with and without reduced motion:
  - All ok, plain and with `--hold-ms 3000 --hold /covers/`.
  - Holding the cover back shifts nothing.
  - At 1440 and 1024 the cover is the LCP element, so a held cover moves LCP to 3 s. The file is 771 bytes gzipped and named in the HTML.
  - `/writing` at 375 shifts 0.12 when Inter Tight 900 arrives. That happens on production too, without covers (0.122–0.130), so it was recorded as debt rather than fixed here.
- **Lighthouse** on `site-built`, simulated throttling, median of 3 (`@lhci/cli@0.16.0`, as `measure:live` uses). Performance 1.0 and CLS 0.001 or less on all four:

  | | Mobile LCP | Desktop LCP |
  | --- | --- | --- |
  | `/writing/baked-content/` | 0.75 s | 0.54 s |
  | `/writing/` | 0.90 s | 0.78 s |

  On mobile LCP equals FCP, so the cover holds nothing back there. Neither page is in Lighthouse CI or `measure:live`.
- **Reviews:** `ecc:code-reviewer`, `ecc:react-reviewer` and `ecc:security-reviewer`: no critical or high findings. Fixed from them:
  - a body with no words drew an empty box;
  - `writeCovers` now refuses a path outside `dist`, though slugs are already `[a-z0-9-]` in the CMS;
  - the card's box is 4:1 for an uploaded cover with no known size.

  Left as they are:
  - hashing the body on each render, which is cheap;
  - the card inheriting the post cover's border, which is intended;
  - printing `where` and `path` unquoted: both come from slugs and schema keys.

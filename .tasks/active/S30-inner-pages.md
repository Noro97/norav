# S30: Inner pages

**Status:** in progress, 2026-12-13
**Origin:** `docs/plan/prompts/S30-inner-pages.md`, Milestone 4 (`docs/plan/milestone-4.md`), D4, D5, D11, D14, D22, D23
**Branch:** `claude/dazzling-lamarr-2f6c2e`, from `main` at 9396b65 (#210 merged, version 45 baked, 53 migrations)

## What's being done

1. **Measure first:** Lighthouse mobile, median of 3, on `/work`, `/about`, `/ru/about`, `/contact` and `/writing`, on `site-built` and on norav.dev.
2. **`/about` in comp B.** The about block, the full experience, the stack and the questions on `PageGrid`, with no eyebrow, no hairline rows and no framed photo. The time axis and the stack's `?tool=` lighting behave as before. The photo asks at low priority with the hero's 360 px copy and stands small beside the name on a phone, so a phone's LCP is text and the page takes the inline stylesheet.
3. **`/work` in comp B.** The case studies as S28's cards, the demos as a new `tiles` layout of `work_index`: two across from 768 px, the demo's first frame with S18's clip under a hover or focus, the words under it.
4. **Landing on a section.** The home page's line to the demos opens `/work` at its top. A section gets its anchor as an `id`, a link to another page keeps a section's fragment, and the page scrolls there once the section is drawn. `resolveLink` gives `/work#demos` the language prefix.
5. **`/writing` in comp B.** The last imported kit section becomes the site's own `Writing`, and the kit goes: its sections, stylesheets, the laptop scaler and the prerender's kit stylesheet. The post page loses its eyebrows.
6. **`/contact`:** the field is S29's; check the page around it.
7. **Migration 0054:** `/work`'s lists to `cards` and `tiles`, and the home page's line to `/work#demos`. No new words, so no copy review unless a page gains some.
8. **Check, PR, merge, migration, publish, snapshot.**

## How it's verified

- Tests first for every behaviour that moves: the `tiles` value in the schema and the form, the tiles renderer and its clip, the section `id`s, the scroll to a fragment, the router keeping a section's fragment, `resolveLink` with a fragment, the about photo's priority and `srcset`, the inline stylesheet on `/about`, 0054.
- `tsc`, lint, the site's, CMS's and schema tests, the build, `size:check`, `chunks:check`, `prerender:check`.
- A build with 0054's effect applied to both snapshots: screenshots at 1440, 1024, 768, 375 and 320 px in both languages, no sideways scroll, an empty console, keyboard focus visible.
- `motion:check` on the four pages in both languages, plain and `--hold-ms 3000`; Lighthouse mobile median of 3 before and after; `measure:live` after the deploy, watching `/ru/`.

## Log

- **Before.** `main` at 9396b65 with version 45 baked. Health: 53 migrations, version 45, published 18:58 UTC.
- **Measured before, `site-built`, Lighthouse 13.6 mobile, median of 3, `cms.norav.dev` blocked:** `/work` 775 ms (the first row's description), `/about` 2,856 ms (the photo, 338 × 451 at 412 px), `/ru/about` 3,304 ms (the photo), `/contact` 771 ms (the field's paragraph), `/writing` 902 ms (the kit's title). CLS 0.0001 everywhere but `/writing`, 0.0007. Performance 100, 96, 92, 100, 100; accessibility 100.
- **Entry before, `size:check` on the Mac:** JS 103.7 KB gzip, 881 bytes left; CSS 16.6 KB gzip, 435 left; content 6,085 left. 55 lazy chunks within budget, 26 routes prerendered.

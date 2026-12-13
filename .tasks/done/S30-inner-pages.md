# S30: Inner pages

**Status:** done, 2026-12-13. PR #211 merged as bf8474a; migration 0054 and version 46 are on production
**Origin:** `docs/plan/prompts/S30-inner-pages.md`, Milestone 4 (`docs/plan/milestone-4.md`), D4, D5, D11, D14, D22, D23
**Branch:** `claude/dazzling-lamarr-2f6c2e`, from `main` at 9396b65 (#210 merged, version 45 baked, 53 migrations)

## What's being done

1. **Measure first:** Lighthouse mobile, median of 3, on `/work`, `/about`, `/ru/about`, `/contact` and `/writing`, on `site-built` and on norav.dev.
2. **`/about` in comp B.** The about block, the full experience, the stack and the questions on `PageGrid`, with no eyebrow, no hairline rows and no framed photo. The time axis and the stack's `?tool=` lighting behave as before. The photo asks at low priority with the hero's 360 px copy and stands small beside the name on a phone, so a phone's LCP is text and the page takes the inline stylesheet.
3. **`/work` in comp B.** The case studies as S28's cards, the demos as a new `tiles` layout of `work_index`: two across from 768 px, the demo's first frame with S18's clip under a hover or focus, the words under it.
4. **Landing on a section.** The home page's line to the demos opened `/work` at its top. A link keeps a fragment that names a section of the page it goes to, and the page scrolls to that section once it is drawn: the section is found by the anchor `BlockRenderer` already writes as `data-section`, with no `id`, and lands under the menu by `scroll-margin-top`. `resolveLink` gives `/work#demos` the language prefix.
5. **`/writing` in comp B.** The last imported kit section becomes the site's own `Writing`, and the kit goes: its sections, stylesheets, the laptop scaler and the prerender's kit stylesheet. The post page loses its eyebrows.
6. **`/contact`:** the field is S29's; check the page around it.
7. **Migration 0054:** `/work`'s lists to `cards` and `tiles`, and the home page's line to `/work#demos`. No new words, so no copy review unless a page gains some.
8. **Check, PR, merge, migration, publish, snapshot.**

## How it's verified

- Tests first for every behaviour that moves: the `tiles` value in the schema and the form, the tiles renderer and its clip, the scroll to a section a fragment names, the router keeping a section's fragment, `resolveLink` with a fragment, the about photo's priority and `srcset`, the inline stylesheet on `/about`, 0054.
- `tsc`, lint, the site's, CMS's and schema tests, the build, `size:check`, `chunks:check`, `prerender:check`.
- A build with 0054's effect applied to both snapshots: screenshots at 1440, 1024, 768, 375 and 320 px in both languages, no sideways scroll, an empty console, keyboard focus visible.
- `motion:check` on the four pages in both languages, plain and `--hold-ms 3000`; Lighthouse mobile median of 3 before and after; `measure:live` after the deploy, watching `/ru/`.

## Log

- **Before.** `main` at 9396b65 with version 45 baked. Health: 53 migrations, version 45, published 18:58 UTC.
- **Measured before, `site-built`, Lighthouse 13.6 mobile, median of 3, `cms.norav.dev` blocked:** `/work` 775 ms (the first row's description), `/about` 2,856 ms (the photo, 338 × 451 at 412 px), `/ru/about` 3,304 ms (the photo), `/contact` 771 ms (the field's paragraph), `/writing` 902 ms (the kit's title). CLS 0.0001 everywhere but `/writing`, 0.0007. Performance 100, 96, 92, 100, 100; accessibility 100.
- **Entry before, `size:check` on the Mac:** JS 103.7 KB gzip, 881 bytes left; CSS 16.6 KB gzip, 435 left; content 6,085 left. 55 lazy chunks within budget, 26 routes prerendered.
- **Measured before on norav.dev, same settings:** `/work` 948 ms, `/about` 1,262 ms, `/ru/about` 1,862 ms, `/contact` 987 ms, `/writing` 951 ms.
- **Built, tests first.** Red, then green, each time:
  - `tiles` in the schema and the CMS form.
  - The tiles renderer: a demo's first frame, its clip only on a hover or focus, heading levels.
  - The about photo: `fetchPriority="low"`, its `srcset`, no framed box.
  - `/writing` as the site's own `Writing`: up to three posts as cards under one title, the empty state, `lang` on the post's own words, and each card's one link.
  - `resolveLink` keeping a fragment after a published page.
  - The router keeping a section's fragment, beside a preview key, and waiting for the next page's sections when there is no view transition.
  - The scroll to a section on a link and on arrival, nothing on back or a query change.
  - 0054, against an empty file.
- **The kit is gone.** `src/components/portfolio-kit/`, `sections/kit/`, its three stylesheets, the laptop scaler, the prerender's kit stylesheet and its check. `kit_writing` stays as a block type, drawn by `Writing`; its `headGlyph`, `headLabel` and `accent` fields are no longer drawn. `allowJs` stays in `tsconfig.json`, because tests import `.mjs` build scripts.
- **Decided (D22):**
  - `/work` draws its case studies as S28's cards and its demos as tiles. `rows` stays the default, but no published list draws it now; S32 decides its fate.
  - The demos list's label, «Live demos», is not drawn: comp B has no eyebrows, and the heading names the section.
  - The home page's line goes to `/work#demos` (D4).
  - The about photo asks at low priority, so a phone's LCP is text and the page takes the inline stylesheet like the others. Lighthouse CI's limit on `/about` goes from 3,150 to 900 ms, the text pages' limit.
- **Seen on the finished pages,** a build with 0054's effect applied to both snapshots:
  - `/work`, `/about`, `/writing` and `/contact` in both languages, at 1440, 1024, 768, 375 and 320 px: no sideways scroll, and only the CMS manifest's CORS error a localhost origin always gets.
  - The home page's line opens `/work#demos` with the demos' heading 96 px from the top, under the 49 px menu. A typed `/ru/work#demos` lands the same way. The Russian line links to `/ru/work#demos`.
  - A post opens from its card, and the post page has no mono eyebrows.
- **Reviews:**
  - Code: approve. The hydration test still looked for the cover inside the card's link and failed; it now looks in the card.
  - React, no critical:
    - `postDate` formatted in the build machine's time zone, a hydration mismatch the day a post is published; it reads in UTC now, tested under `TZ=Asia/Yerevan`.
    - A link to a section of the page the reader is on did nothing, since the browser has no `id` to jump to; the router lands it now.
    - The post page marked its whole `<article>` with the post's language; now only the title, excerpt, body and tags.
    - A cover band that hid left the date's 12 px margin at the top of the card; the space is the band's now.
  - Security: 0054 is scoped, idempotent and keeps an editor's link. The router forwards only a fragment that names a real section and the preview key from the current address.
  - Accepted and noted:
    - A shared `/work#demos` paints at the top and moves to the section once the page hydrates.
    - On the `createRoot` path (an address not prerendered) the scroll may land on a section's loader.
    - A cover that fails before hydration keeps its band, but the prerendered page only names covers the build drew.
    - A link to `//about` in post HTML, which predates S30, would reach `history.pushState` as a protocol-relative address. Left as a follow-up.
- **`motion:check`** on `/`, `/ru/`, `/work`, `/ru/work`, `/about`, `/ru/about`, `/contact`, `/ru/contact`, `/writing` and `/ru/writing`, at 1440, 1024, 768, 375 and 320 px, reduced motion off and on: 100 of 100 pass plain and 100 of 100 with `--hold-ms 3000`.
  - `/work` reads 0.003 at 375 px, and `/writing` 0.03 at 320 px, where the post's title wraps at another word in the fallback face, the string S25 already listed for `/writing/baked-content`.
  - Two more shifts stand out. `/ru/about` reads 0.0042 to 0.0119 at 1024, 768 and 320 px, against 0.0001 on `main`: with the fallback face, the intro's Russian paragraph takes three lines instead of two.
  - `/ru/contact` reads 0.05 at 1024 px, the footer moving, and `main` reads the same, so it came with S29, not S30. It doesn't come from a font swap, since the fallback moves the field by 1 px. S32's sweep looks at it.
- **Lighthouse after,** the same build, mobile, median of 3, `cms.norav.dev` blocked:
  - `/work` 776 ms, LCP the first card's description.
  - `/about` 753 ms (2,856 before), LCP the intro paragraph.
  - `/ru/about` 788 ms (3,304 before), LCP the intro paragraph.
  - `/contact` 752 ms (771 before).
  - `/writing` 752 ms (902 before), LCP the first post's excerpt.
  - CLS 0.0001 on all five, performance and accessibility 100 on all five.
- **Entry after,** `size:check` on the Mac, the build Vercel ships with version 45: JS 103.6 KB gzip, 1,011 bytes left (881 before); CSS 16.5 KB gzip, 473 left (435 before); content 6,085 left, unchanged. On CI expect about 120 and 20 bytes less. 57 lazy chunks within budget (55 before); 26 routes prerendered, 0 problems.
- **Lazy chunks, raw/gzip, before then after:** `WorkIndex` 9,496/3,516 to 7,070/2,597, with S28's cards and the new tiles in `WorkCards` (5,534/2,366, from `WorkIndex`); `AboutHero` 3,860/1,538 to 3,382/1,433; `ExperienceTimeline` 5,030/1,873 to 4,489/1,705; `Stack` 2,441/1,057 to 2,012/962; `Faq` 1,052/543 to 700/412; `ContactCTA` 3,979/1,857 to 3,873/1,812. The kit's `writing` (2,832/1,288), `KitFrame` (253/216) and `KitFrame.css` (4,012/1,251) are gone; `Writing` is 2,698/1,451.
- **Checks on this build:** `tsc`, lint, `npm test` (119 files, 1,239 tests), `npm --prefix db test` (347), `npm --prefix cms run typecheck`, `npm --prefix cms test` (187), `npm --prefix cms run build`.
- **Production, rehearsal.** Health before: 53 migrations, version 45. A backup, `norav-content-2026-12-13-s30.dump`: the runbook names the file by the UTC date, still the 13th, so the suffix keeps the owner's S28 backup, `norav-content-2026-12-13.dump`. It was restored into a local Postgres, 53 migrations and version 45, and 0054 applied there. The dry run read 6 changes, all expected:
  - In both languages, the home page's case-study line went from `linkHref` `/work` to `/work#demos`. Russian has no `linkHref` of its own, so it follows English, and there was no "Russian may be behind".
  - `/work`'s case studies got `layout: cards` and its demos `layout: tiles`.
  - Checksum `bb7ba5a85648`.
- **Merged.** PR #211 merged as bf8474a at 20:27 UTC, once CI passed on 0e410dd, Lighthouse CI included, with `/about` under its new 900 ms limit.
- **Production.** The main checkout was pulled to bf8474a, with `cms` and `db` reinstalled from their lockfiles. 0054 went to production (54 migrations). Production's dry run read the same 6 changes and the same checksum as the rehearsal. Released as version 46 at 20:28 UTC, with `rebuild: not_configured`. `health` read 54 migrations and version 46, and the manifest version 46, checksum `bb7ba5a85648`.
- **After.** The snapshot PR from `claude/s30-snapshot` bakes version 46, whose snapshots differ from version 45 only in those three places per language. `measure:live` and the clicks on norav.dev follow its deploy.

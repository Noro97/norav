# S20: Between pages

**Status:** done, 2026-12-12. Code in PR #188, 0048 on production, version 40 live.
**Origin:** `docs/plan/prompts/S20-between-pages.md`, started by S19's session (D24).
**Branch:** `claude/s20-between-pages-eecbaa`, from `main` at 4eb773e.
**Production at the start:** 47 migrations, version 39, published 2026-12-11T09:11:36Z (`api/health`).

## S19's leftovers, done first

- `npm run measure:live` after version 39's snapshot deploy (PR #184): `/` 0.99 s, `/ru/` 0.97 s, median of five runs, first byte 92 and 90 ms. Within D11's 1.0 s.
- The proof links on norav.dev, clicked: the three on `/` lead to `/about` and the fourth to `/work/proof`, and on `/ru/` to `/ru/about` and `/ru/work/proof`. Each is an in-app navigation that lands at the top of the page. Once, the first click into `/about` landed at 901 px after reaching the top; four more clicks, with a scroll listener, read 0 every time.

## What's being done

1. **Transitions**, tests first. react-router 7 offers `viewTransition` only in its data and framework modes, and the site runs `BrowserRouter`, so the site wraps its own navigation:
   - one click handler for links the app draws, now on the header too, that calls `document.startViewTransition` where it exists and plain navigation where it doesn't;
   - the update waits until the router has drawn the address and scrolled, so the new state is captured at the top of the new page;
   - a link inside a heading (a work row's title) and the new page's H1 share `view-transition-name: page-title`, set only for the transition and only without reduced motion;
   - the root crossfades over `quick` (150 ms) in both forms; the title moves over `base` with `arrive`; under reduced motion only the crossfade;
   - a link to another page drops its own hash, since that page starts at its top and the content's only cross-page anchors are `/lab/#…`, which the server serves; in preview the preview fragment rides along; a hash link to the page the reader is on stays the browser's, and a link to the address the reader is on replaces its history entry, as `<Link>` does;
   - on hover, focus or touch, the sections the destination page renders are fetched (not the browser-only demo widgets, which S22 mounts on visibility), and nothing under Save-Data;
   - the transition's own code is a 0.5 KB chunk fetched at that same moment (`src/lib/load-page-transition.ts`); a click before it arrives navigates as before.
2. **404 map.** `NotFound` draws every published page of the language as a nested list of links, laid out as a map from 768 px and a plain list below. A page's parent is its nearest published ancestor, else the page whose work index lists it, else home. After mount, the requested path is drawn as a dead end beside the nearest real page (by edit distance on the path, then the deepest ancestor).
3. **Your time and mine.** `contact_cta` gains four optional fields: `timeLabel`, and `timeAhead`, `timeBehind` and `timeSame`, where `{gap}` becomes the difference. The block draws a box of the final height with the label and `profile.location.timezone` (`UTC+4`, from `facts.md`). After hydration the client writes Yerevan's time, with the minute in `secondary-400` (rust), and how far ahead of or behind the reader it is, from `Intl` alone. No label, no line: version 39 renders as today.
4. **Check** with the `motion:check` procedure, reduced motion on and off, English and Russian, `/ru/` to `/ru/work/norav` included. Firefox and Safari without view transitions behave as today.
5. **Code PR**, rendering correctly with version 39. It carries 0048, as S15 and S16 carried theirs, because `migrate` runs from `main`: so the copy review (G3) comes before the merge, and the PR waits for it without `merge-when-green`.
6. **Migration 0048**: the four fields in `en` and `ru` on both contact blocks, each only where it is empty, with its test block. Then the copy review (G3).
7. **Publish** through the runbook, then the snapshot PR.

## How it'll be verified

- Unit tests: the transition wrapper (with and without `startViewTransition`, reduced motion, the title name set and cleared, the hash), the prefetch, the site map and the nearest page, the time line's arithmetic and its hydration, the schema and the migration.
- `tsc`, lint, tests, build, `size:check`, `chunks:check`, `prerender:check`, CMS and schema tests.
- `motion:check` plain and held at 1440, 1024, 375 and 320 px; a CDP run that clicks a work row and reads the transition's pseudo-elements, its timing, the scroll and the layout shifts; Lighthouse mobile on `/` and `/ru/`.

## Budgets

The first build with everything in the entry left 222 bytes of gzip on a Mac (about 70 on CI; `main` had 971 on CI). Three moves brought it back:

- the not-found page and its map are a lazy chunk, preloaded by `main.tsx` when the page is 404.html, so its markup doesn't blink;
- the transition's code is a lazy chunk fetched on intent;
- `react-i18next` imports `use-sync-external-store/shim`, whose fallback for React before 18 cost the entry 0.4 KB gzip; under React 19 it hands back React's own hook, server and browser alike, so `vite.config.ts` points that import at `src/lib/use-sync-external-store-shim.ts`.

The map's styles moved out of the utilities into `src/styles/site-map.css`, which comes with the chunk and is linked in `404.html` (`chunkStylesheets` in `scripts/prerender.mjs`; `prerender:check` fails without it). After the time line and the review fixes: JS 103.7 of 104.6 KB gzip, 922 bytes left on a Mac; CSS 16.3 of 17.0 KB, 725 left.

## Approved copy (G3, the owner, 2026-12-12)

The owner answered "yes" to all three questions on the finished pages, from screenshots of `/contact`, `/ru/contact` and the home page's contact block at 1440, 375 and 320 px with 0048's copy built in.

| Field | English | Russian |
| --- | --- | --- |
| `timeLabel` | Time in Yerevan | Время в Ереване |
| `timeAhead` | {gap} ahead of you | на {gap} позже, чем у вас |
| `timeBehind` | {gap} behind you | на {gap} раньше, чем у вас |
| `timeSame` | the same as yours | как у вас |

The line shows in both contact blocks, on `/` and `/contact`, in both languages. `{gap}` is `Intl`'s, such as "1 hour 30 minutes" and «1 час 30 минут».

## Checks before the merge

- `tsc`, lint, `npm test` (110 files, 994 tests), build, `size:check` (JS 103.7 of 104.6 KB gzip, 922 bytes left on a Mac; CSS 16.3 of 17.0 KB, 725 left), `chunks:check` (54 lazy chunks: the transition 0.54 KB, the not-found page 1.77 KB plus 0.46 KB of CSS), `prerender:check` (26 routes and `404.html`). CMS typecheck, 165 tests, build; schema tests 290 checks with 0048's block.
- Three reviews, `ecc:code-reviewer`, `ecc:react-reviewer` and `ecc:security-reviewer`: nothing critical or high. Taken from them: a click left waiting for its sections is dropped when the reader has moved on (Back, another link); a transition clears only the names it set; a link to the address the reader is on replaces its history entry; a link to another page drops its own fragment; spaces a screen reader hears around the time line's dots; the 404 map hides a list that holds only the dead end, and the path beside each link; a page listed by its own sub-page keeps its place in the map; 0048 writes only rows with an empty field, so complete rows keep their `updated_at`.
- `motion:check` on `/`, `/ru/`, `/work/norav`, `/ru/work/norav` and `/contact`, four widths, reduced motion off and on, and on `/` and `/ru/` with `--hold-ms 3000`: every line ok, the shifts `main`'s to the digit.
- With 0048's copy patched into the snapshots: the time line is 22 px tall at 1440 and 43 px at 375 and 320 before and after hydration. `/contact` gains one shift of 0.00003, "UTC+4" moving sideways at `document.fonts.ready` (65 ms cold, 21 ms with Inter cached) as the label changes width, not at hydration. `/ru/contact`'s font-swap shifts, without the line and with it: 0.0030 and 0.0027 at 1440, 0.0093 and 0.0093 at 1024, 0.0064 and 0.0077 at 320; the paragraph above reflows either way, and the line is one more box below it.
- A CDP run on `site-built`: a work row clicked, EN and RU, 1440 and 375, names the row's `h3` in the old state and the page's `h1` in the new, clears both, runs `page-title` 300 ms and the root 150 ms, lands at the top, with no shift and an empty console. Reduced motion: the root alone. A header link crossfades; Back runs none. The 404 map: columns at 1440 with `/work/prooof` under `/work/proof`, a list at 375 with `/ru/rabota` under `/ru`.
- **INP.** No baseline was recorded, so the same CDP clicks ran on norav.dev, which ran `main`: Event Timing gave 16 to 32 ms for `pointerdown`, `pointerup` and `click`. On the branch, three runs: 16 to 24 ms, and 48 once, on a cold first run.
- Lighthouse in CI on PR #188 passed on `/`, `/ru/`, `/work/norav` and `/about`.
- Not checked: an engine without view transitions. That path calls `navigate()` as before, covered by unit tests.

## After the merge

- **The code.** PR #188 merged as ef4839d on 2026-12-12 at 11:05 UTC, every check green, after the owner's yes.
- **Production.** Backup `norav-content-2026-12-12.dump`, rehearsal on a restored copy, 0048 applied, and the production dry run identical to the rehearsal's: 16 lines, the four fields on both contact blocks in `en` and `ru`, checksum `ba8389b47c54`. Version 40 released at 11:07:22 UTC; `health` reads 48 migrations and version 40. `rebuild: not_configured`, so the snapshot PR rebuilds the site.
- **The snapshot build.** JS 103.7 of 104.6 KB gzip (917 bytes left), CSS 16.3 of 17.0, Russian content 71.4 of 76.0 KB; 26 routes prerendered without problems, and the time line's static form in `/contact`, `/ru/contact`, `/` and `/ru/`.
- **Links that leave the app**, clicked on norav.dev after #188 deployed, since the header's links now go through `useRouterLinks`: the header's RU on `/work/norav` and EN on `/ru/work/norav`, and the footer's Lab on `/` and `/ru/`. Each loads a new document at its address, in its language.
- **Still to do:** `npm run measure:live` after the snapshot PR deploys.


# S20: Between pages

**Status:** in progress, 2026-12-12.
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

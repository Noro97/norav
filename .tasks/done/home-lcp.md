# The home page's first paint waits for no stylesheet request

**Status:** done, 2026-12-08. PR #171 merged as 1701bdf.
**Origin:** the 2026-12-07 audit. `npm run measure:live` read `/` at 1.06 and 1.03 s and `/ru/` at 1.05 and 0.97 s, against D11's 1.0 s, while `/work/norav` says the home page's LCP is under a second. The owner asked to start S15's session with this.
**Branch:** `claude/home-lcp`, from `main` at 95bc9f0. Its own PR, so the fix doesn't wait on S15's copy review.
**Production at the start:** 44 migrations, version 36.

## What the measurements showed

Lighthouse's mobile preset simulates LCP (Lantern). On `/` the LCP is the thesis, text, so the estimate is built from what the first paint depended on in the observed trace: the document, the stylesheet, and the main-thread tasks of the first parse, layout and paint.

- Five live runs: 909–1140 ms. The same ten requests started before the paint in four of them.
- Blocking three fonts the first screen doesn't need: no better, 1022 and 1023 ms medians.
- Blocking the entry script and the snapshot: 900–946 ms, medians 910 and 923, against 963 and 982 for the control, interleaved.
- Six traced runs: Chrome marks the script and the snapshot `NonBlocking`, yet the estimate rose to 991–1031 ms when either finished in the same moment as the stylesheet (502 and 502 ms, 666 and 667 ms), and stayed at 915–920 ms when neither did. The task that handled the stylesheet's arrival and painted also handled theirs, so the estimate waited for their simulated download.
- Locally, the same build with the stylesheet inlined in the head: 904 → 780 ms, five runs each.

## What was built

1. `inlineStylesheetPlugin` in `vite.config.ts` writes the entry's stylesheet into the shell's head as a `<style>`, ahead of the module script, through `scripts/inline-stylesheet.mjs`. The file stays in `dist`, and its link stays too, `disabled`. A lazy chunk that imports the entry lists that stylesheet among its dependencies, and Vite's preload helper skips one the document already links, so `SystemsStack` and `LogisticsWidget` load without fetching it. Chrome 158 neither fetches nor applies a disabled stylesheet link, checked on a test page before relying on it.
2. A page whose first screen is a picture links the stylesheet instead: `fillShell` gives it back the head Vite built when its body preloads an image at high priority. Today that is `/about` and `/ru/about`, whose files are byte-identical to `main`'s.
3. `size:check` counts a stylesheet the head carries against the CSS budget, and leaves a disabled link out: 15.4 KB gzip of 17.0, the same bytes as the file.
4. `prerender:check` fails a page whose stylesheet doesn't suit its first paint: in the head of a text page, linked from a picture page.

## Why picture pages link the file

With the stylesheet in the head every page is about 15.5 KB gzip larger: `/about` 23.4 KB against 7.9, past the first round trip's 14.6 KB. Lantern starts every request after the document has finished, so `/about`'s photo started a round trip later. Interleaved on one server, four rounds of three runs each, `/about` read 2853 ms in 9 of 12 runs linked and 3005 ms in 9 of 12 inlined, with performance 0.96 against 0.95. The other runs read about 3633 ms in both. A first comparison across two `vite preview` servers had disagreed: identical bytes read 2853 on one and 3004 on the other, so only the interleaved runs count.

## How it was verified

- Tests first: `inline-stylesheet.test.ts` (new), `bundle-size.test.ts` and `prerender.test.ts`. `tsc`, lint, 633 tests.
- The Vercel-like build, `size:check`, `chunks:check`, `prerender:check`: 26 routes, 0 problems.
- `site-built` in Chrome: `/` at 1440 px loads `SystemsStack` and the motion chunk and no `index-*.css`; `/demos/nexusroute` draws the map at 460 px and fetches only `MapView-*.css`; `/writing` fetches only `KitFrame-*.css`; `/about` at 500 px, the window's least, has no sideways scroll. The console holds only the CMS's CORS refusal of `localhost`, which a build with `VITE_CMS_URL` always shows there.
- `npm run motion:check`, plain on `/`, `/ru/`, `/about` and `/work/norav`, and with `--hold-ms 3000`: all pass, with the same font-swap shifts as `main`.
- Lighthouse 13.6 via `@lhci/cli` 0.16, five runs per page on this Mac, `main` against this branch: `/` 903 → 781 ms, `/ru/` 903 → 792, `/work/norav` 903 → 775. Performance 100 on the text pages. `/about` is `main`'s file, and read 2853 ms in the interleaved runs above.

## Local baseline for STATE

Lighthouse 13.6.0 through `@lhci/cli` 0.16.0, mobile preset, median of 5, Chrome 158, `cms.norav.dev` blocked. "main" is 95bc9f0 and "PR" is 5ebf4e9, both built with `VITE_CMS_URL=https://cms.norav.dev` and served by `vite preview`. `/about` is the interleaved figure from "Why picture pages link the file"; the same file read 3.00 s in a plain five-run set on another server.

| Page | Build | Perf | A11y | BP | SEO | LCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | main | 100 | 100 | 100 | 100 | 0.90 s | 0.004 | 279 KB |
| `/` | PR | 100 | 100 | 100 | 100 | 0.78 s | 0.004 | 279 KB |
| `/ru/` | main | 100 | 100 | 100 | 100 | 0.90 s | 0.000 | 313 KB |
| `/ru/` | PR | 100 | 100 | 100 | 100 | 0.79 s | 0.000 | 313 KB |
| `/work/norav` | main | 100 | 100 | 100 | 100 | 0.90 s | 0.000 | 317 KB |
| `/work/norav` | PR | 100 | 100 | 100 | 100 | 0.77 s | 0.000 | 317 KB |
| `/about` | main and PR, one file | 96 | 100 | 100 | 100 | 2.85 s | 0.000 | 317 KB |

## Handed over on 2026-12-08, and done the same day

1. CI's five attempts on 46f2351, attempts 2 to 6 of run 47909665839. Their median runs gave limits of 900, 900, 900 and 3150 ms for `/`, `/ru/`, `/work/norav` and `/about`, now in `lighthouserc.json` and `ci.yml`'s comment. The table and what it says about the margin are in STATE's "Baseline, 2026-12-08, home LCP".
2. That section holds the local table above too, and the focus paragraph has a line on this PR.
3. The `merge-when-green` label is on.

## After the merge

- CI on the merged head, 06683e9, passed under the new limits: `/` 830 ms, `/ru/` 759 and `/work/norav` 818 against 900, `/about` 2900 against 3150. `/` at 830 is above all five calibration attempts, at 0.92 of its limit.
- Production served the new head within minutes: `/` has the `<style>` and the disabled `index-DERRvFDw.css` link, and its entry is still `index-bRWVY0qp.js`.
- `npm run measure:live`, two reads of five runs each, first byte 86–89 ms: `/` 1.01 and 0.97 s, `/ru/` 0.99 and 0.99 s, against 1.06 and 1.03 s, and 1.05 and 0.97 s, in the audit. The live median moved about 0.05 s on `/`, where the local runs moved 0.12 s, and it still sits on the 1.0 s line. Posted on PR #171, and recorded in STATE's line on `/work/norav`'s "under a second".
- S15's code PR moved this file here, after rebasing onto the merge.

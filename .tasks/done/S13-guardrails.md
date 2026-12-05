# S13: Guardrails and room

**Status:** done, 2026-12-05. PR #169. Version 36 unchanged; nothing ran on production.
**Origin:** `docs/plan/prompts/S13-guardrails.md`, the first session of Milestone 3 (D24).
**Branch:** `claude/s13-guardrails-937cd8`.

## What was done

1. Baseline on `main`: entry and content sizes on Node 20 and 26, Lighthouse on `/`, `/ru/`, `/work/norav` and `/about`, local and live.
2. Node 26 in `engines`, `.nvmrc` and every CI job.
3. The `projects` and `terminal` strings leave the entry chunk.
4. An import guard on the build's chunk graph.
5. Lower entry budgets, and a budget for every lazy chunk.
6. `npm run measure:live`.
7. Lighthouse CI on four routes, LCP thresholds from CI's own medians.
8. Confetti under reduced motion, dead CSS and the unused illustrations removed.

## How it was verified

- **Node 26.11.1, every command in `CLAUDE.md`:**
  - site: `tsc`, lint, 549 tests, build, `size:check`, `chunks:check`, and `prerender:check` on 26 routes;
  - CMS: typecheck, 165 tests and build;
  - schema: 248 tests.
- **Vercel follows `engines`.** Both preview builds of #169, `norav` and `norav-cms`, log "Node.js Version '26.x' will be used instead" of the projects' own "24.x". So production built on Node 24 until this merge, not 20.
- **The guard catches a misplaced module.** A static `canvas-confetti` import in a section made `chunks:check` exit 1; reverting it made it pass.
- **`src/i18n/__tests__/hydration.test.tsx`** prerenders `/work/norav`, `/ru/work/norav` and `/work/proof` with `renderRoute`, loads `main.tsx` from a fresh module graph, and asserts:
  - the strings weren't there before hydration;
  - React kept the server's element;
  - it shows the server's text;
  - nothing reached `console.error` except React's note that two renderers share the test's one process.
  It also opens the terminal and runs `help`.
- **`site-built` at 1440 and 375 px**, on `/`, `/ru/`, `/work/norav`, `/ru/work/norav` and `/about`:
  - every page hydrated, with no raw key on any of them;
  - no horizontal overflow;
  - the console was empty on a fresh origin;
  - the Russian terminal answered `help` in Russian.
  The console check needs a build without `VITE_CMS_URL`: with it, the CMS refuses localhost by CORS.
- **The `projects-*.js` chunk held back 4 s** through a local proxy in front of `site-built`, on `/work/norav` and `/ru/work/norav`:
  - the labels were the server's from the first frame;
  - no text node changed, and CLS was 0;
  - the only mutation was the reveal classes. Their 8 px `translateY` happens with or without the delay.
- **Reviews.** `/ecc:code-review` and `/ecc:react-review` found nothing critical or high. Their fixes:
  - `measure:live` passed with no reports at all, and now fails a page with fewer runs than it asked for (MEDIUM);
  - the namespace tests no longer depend on their order;
  - the hydration test no longer swallows other console errors;
  - the modal test now names its button in words.

## Budgets set

- **Entry:** 322.5 KB raw, 104.6 KB gzip. That's 317.8 / 103.0 measured on the Vercel-like build, plus 1.5 KB gzip and its raw equivalent.
- **Lazy chunks**, gzip:
  - motion 3 KB, diagrams 12, gl 8;
  - Russian strings 1.5;
  - OmniGrid 57, Leaflet 46, framer-motion 45;
  - any other 40.
  The table with the largest chunk under each is in `STATE.md`, "Entry bundle, 2026-12-05, S13".
- **Live LCP:** 1.0 s, the median of five runs on `/` and `/ru/` (`measure:live`).
- **Lighthouse CI:** 0.95 in every category on `/`, `/ru/`, `/work/norav` and `/about`.
- **LCP limits from five CI attempts on #169:** `/` 1000 ms, `/ru/` 1000, `/work/norav` 1000, `/about` 3150. Each is the median of the attempts' medians (907, 906, 906 and 2857 ms) plus 10%, rounded up to 50 ms. The per-attempt numbers are in `STATE.md`.

## Departures from the brief

- **The guard reads its own chunk graph, not Vite's manifest.** The manifest lists a chunk's imports, not the libraries bundled into it, so it can't see framer-motion inside a chunk. A plugin in `vite.config.ts` writes `chunk.moduleIds` for every chunk.
- **"Name the chunks so the check can find them."** Chunks split from `src/motion/`, `src/diagrams/` and `src/gl/` are named `motion-`, `diagrams-` and `gl-`, so they're easy to spot. The check still knows a chunk by its facade module, because Rollup names a chunk after its first module, and `src/lib/motion.ts` would make a `motion-*.js` too.
- **Three named budgets over 40 KB, and one for the Russian strings.** The brief named none of them; each is explained in `STATE.md`.
- **`measure:live` fetches each page once before measuring.** A cold edge measures the CDN rather than the page. The first byte's median is printed beside LCP, so a slow edge still shows.
- **The PR was opened without `merge-when-green`.** The label went on once five CI attempts had set the LCP limits.

## Progress

- Production on 2026-12-05: 44 migrations, version 36.

## Baseline, 2026-12-05, `main` at b63f9b0, version 36 baked

**Sizes.** `npm ci` in this worktree, then `npm run build`, then `size:check`:

| Build | Entry JS raw | Entry JS gzip | CSS | Content en | Content ru |
| --- | --- | --- | --- | --- | --- |
| Node 26, no `VITE_CMS_URL` (what CI built) | 322.3 KB | 105.0 KB | 100.2 / 15.0 | 54.9 / 18.7 | 70.4 / 22.7 |
| Node 20, no `VITE_CMS_URL` | 322.3 KB, same file `index-3ThbfcL-.js` | 105.2 KB | 100.2 / 15.0 | 54.9 / 18.7 | 70.4 / 22.8 |
| Node 26, `VITE_CMS_URL=https://cms.norav.dev` | 324.4 KB, `index-C_tgpSYP.js` | 105.7 KB | same | same | same |
| Live `norav.dev`, 2026-12-05 | 324,398 B, `index-C_tgpSYP.js`, byte-identical to the row above | 105.7 KB (macOS `gzip -9`) | | | |

**The 2 KB isn't Node.** Node 20 and 26 build the same entry byte for byte; only gzip differs, by 0.2 KB, because their zlib differs. The 324.0 KB the plan quotes is the main checkout's `dist` from 2026-12-03 23:00 (324,033 B), which carries `localhost:3300`: `vite.config.ts` loads `.env`, the main checkout has one, and `VITE_CMS_URL` keeps `ContentProvider`'s idle checksum refresh in the entry. Without the variable `cmsOrigin()` is `undefined` and the minifier drops that path, about 2.1 KB raw and 0.7 KB gzip. Vercel builds with it (the live entry holds `https://cms.norav.dev` and `/api/public/manifest`). So CI has been budgeting a build that never ships: production is past the 323 KB raw limit today, at 324.4.

**Lighthouse 13.6.0, `@lhci/cli` 0.16.0, mobile preset, median of 3**, local on `site-built` serving the Vercel-like build with `cms.norav.dev` blocked; live from Yerevan:

| Page | Where | Perf | A11y | BP | SEO | LCP (runs) | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | local | 100 | 100 | 100 | 100 | 0.90 s (903, 903, 903) | 0.004 | 285 KB |
| `/ru/` | local | 100 | 100 | 100 | 100 | 0.90 s (903, 903, 902) | 0.000 | 322 KB |
| `/work/norav` | local | 100 | 100 | 100 | 100 | 0.90 s (903, 905, 903) | 0.000 | 324 KB |
| `/about` | local | 95 | 100 | 100 | 100 | 3.00 s (3004, 2853, 3633) | 0.000 | 327 KB |
| `/` | live | 100 | 100 | 100 | 100 | 1.03 s (1152, 1030, 999), TTFB 380–490 ms | 0.000 | 288 KB |
| `/ru/` | live | 100 | 100 | 100 | 100 | 0.94 s (945, 936, 938) | 0.000 | 325 KB |
| `/work/norav` | live | 100 | 100 | 100 | 100 | 0.94 s (953, 944, 944) | 0.000 | 327 KB |
| `/about` | live | 100 | 100 | 100 | 100 | 1.88 s (1856, 1883, 1913) | 0.000 | 330 KB |
| `/` | live, 5 runs | 100 | 100 | 100 | 100 | 0.94 s (937, 1053, 998, 936, 939), TTFB 84–144 ms | 0.000 | 288 KB |
| `/ru/` | live, 5 runs | 100 | 100 | 100 | 100 | 0.99 s (1009, 1001, 986, 951, 989) | 0.000 | 325 KB |

- The first live set met a cold edge: server response 380–490 ms against 84–144 ms an hour later. A live median moves with where and when it's measured.
- `/about`'s LCP is the photo. Observed, it paints at 50–60 ms locally and 650–800 ms live, but Lighthouse's simulation counts every request that starts before that paint, the lazy section chunks included, so it reads 2.9–3.6 s locally and 1.9 s live (1.09 s at S8). Performance sits at 95, on the CI threshold.
- `/ru/` live sits at 0.99 s, at the 1.0 s line `measure:live` will draw.

**Namespaces**, minified JSON: `en/projects` 5.3 KB raw, 2.0 KB gzip; `en/terminal` 2.0 and 1.0; `ru/projects` 6.8 and 2.7; `ru/terminal` 2.5 and 1.3; the Russian strings chunk is 10.5 KB raw. Every Russian key has its English twin in all three namespaces.

## Follow-ups

- **`/about` holds 0.95 by one or two points.** Its performance is 95–96 because Lighthouse's simulated LCP of the photo counts fonts and lazy chunks. If CI drops it below 0.95, look at the photo first: it's 46 KB at 680×902 for a 338×451 box on a phone.
- **The hero's subtitle shifts on CI's runner as the fonts swap in.** CLS is 0.022 on `/`, as on `main` before S13, and 0.090 on `/ru/`. Locally and live it reads 0.000–0.004. It's in the Tech debt register for S14, which works on the hero.
- **Under reduced motion, Add to Cart gives no sign it worked.** The modal closes 600 ms after the click, and nothing else happens. Confetti was the only feedback before, so this isn't new. A static "Added" in a `role="status"` region would do. It's a visible change, so it wasn't made here.
- **Node 26 prints a deprecation warning.** It says `module.register()` (DEP0205) during `vitest` and `vite build`, from `@tailwindcss/node`, which registers its loader hook that way (`node --trace-deprecation` shows the line), not from this repo's code. It's harmless until a Node release removes the API; a Tailwind update should bring `registerHooks()`.

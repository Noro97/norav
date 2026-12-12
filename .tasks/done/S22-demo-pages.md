# S22: Demo pages

**Status:** done, 2026-12-12. PR #191.
**Origin:** `docs/plan/prompts/S22-demo-pages.md`, started by S21's session (D24).
**Branch:** `claude/busy-rosalind-1a139d`, from `main` at 5331258 (PR #190 merged).
**Production:** 48 migrations, version 40, unchanged. Nothing ran on production.

## What was done

1. **Measured first** (below): on `/work/proof` the widget redrew its own header once its code and the web font came, and that redraw was the LCP.
2. **A blueprint per demo.** Each demo block is a lazy chunk (`src/components/sections/blueprints/<demo>.tsx`) holding `DemoFrame` (label, heading, description, pills) and the widget at rest drawn in HTML on the widget's own class constants (`blueprints/layout.ts`), both prerendered, `aria-hidden` and `inert`. The widget is a second lazy component (`demoCode`) and its root is `Arrive`, which fades it in over the blueprint (`motion.duration.base`, `motion.easing.arrive`), or swaps them at once in the gentle form. NexusRoute waits, unseen, for its map before it fades in. `KeepBlueprint` brings the blueprint back when the widget's chunk fails or the widget throws.
3. **Mount on visibility.** In the first screen a demo mounts at once; further down, when it comes within a screen (`whenInView`, margin `100%`).
4. **`/work/proof`'s LCP** is the frame's description, prerendered and never redrawn: `motion:check` reads it at 36–48 ms after load with the widget's chunk held back.
5. **Lighthouse CI** checks `/work/proof`; its limit is below.
6. `WidgetPlaceholder.tsx` and `inBrowserOnly` are gone. `chunks:check` and `entry-imports.test.ts` keep frame and blueprint code out of the entry. `motion:check` counts a live demo as one box, its stage (`[data-demo]`), and counts the chunk `--hold` names as held.

## Decided

- **HTML, not SVG.** An SVG would carry each breakpoint's size and couldn't follow text that wraps differently in English and Russian; HTML on the widget's classes is its size at every width.
- **In the demo's chunk, not drawn by the build.** The entry gains one `named()` import per demo and loses the old placeholder, so it has more room than before.
- **Design changes that follow:** all five demos wear the standard frame header (OmniGrid loses its own header, rule and secondary pills); Merch, NexusRoute and Proof are top-aligned; NexusRoute's header sits left of its stage; Merch's JSON panel is full height from the start; NexusRoute's log line keeps its room; OmniGrid's glow is held to the top and its table is 600 px tall while rows load; FilterGraph's URL card shows the address without a trailing slash.
- A FilterGraph link with filters in its query draws a different stage once the demo arrives: the prerendered page can't know the query.

## Before

Lighthouse 13 (`@lhci/cli` 0.16), mobile preset, median of 3, `cms.norav.dev` blocked locally.

| Page | `site-built` perf | LCP | CLS | Live perf | LCP | CLS |
| --- | --- | --- | --- | --- | --- | --- |
| `/work/proof` | 92 | 3.34 s | 0 | 97 | 2.48 s | 0 |
| `/demos/nexusroute` | 90 | 3.65 s | 0.011 | 97 | 2.56 s | 0.009 |
| `/demos/omnigrid` | 81 | 3.76 s | 0.176 | 92 | 1.32 s | 0.176 |
| `/demos/filtergraph` | 90 | 3.61 s | 0 | 100 | 0.97 s | 0 |
| `/demos/merchforge` | 92 | 3.34 s | 0.003 | 99 | 1.96 s | 0 |

`vite preview` serves files uncompressed, so `site-built` reads higher than live. Entry: 698 bytes of gzip left.

## After

Same tools, on `site-built`. Live numbers follow the merge.

| Page | `site-built` perf | LCP | CLS | LCP element |
| --- | --- | --- | --- | --- |
| `/work/proof` | 100 | 0.78 s | 0 | the frame's description |
| `/demos/nexusroute` | 82 | 5.01 s | 0.018 | a map tile |
| `/demos/omnigrid` | 100 | 0.77 s | 0 | the frame's description |
| `/demos/filtergraph` | 100 | 0.75 s | 0 | the frame's description |
| `/demos/merchforge` | 100 | 0.77 s | 0.020 | the frame's description |

- **NexusRoute reads worse, and the map comes sooner.** Before, its stats and stress test stood above the map on a narrow screen, so the map was below Lighthouse's first screen and the description, painted late, was the LCP. Now the map sits under the frame and its tiles are the largest thing on screen: the LCP is the first tile, and Lighthouse's simulation of slow 4G puts it at the end of the chain entry, demo chunk, widget, Leaflet, tile host. In the same runs, unthrottled, the tiles arrived sooner than before (first at 827 ms against 1066, last at 1000 against 1583), and `motion:check` reads the tile as LCP at 0.86 s at 412 px. Fetching the widget's code as the page hydrates moved the simulated LCP 0.12 s, and a `preconnect` to the tile host 0.02 s; neither was kept. The way down is a picture of the map in the blueprint, which is a follow-up.
- **The 0.018–0.020 CLS** on NexusRoute and Merch at 412 px is the web font arriving at 30–50 ms, before any demo code: text in the blueprint's cards rewraps. `motion:check` reads 0.012–0.020 at 320–412 px and nothing at 1024 or 1440. It is under 0.1 and left as a follow-up.
- **Entry:** CI measures 1046 bytes of gzip left (S21 left 698); locally 1167.

- **Lighthouse CI on `/work/proof`:** five attempts on run 49017911873 read 803, 817, 756, 758, 807 ms; median 803 ms, limit 900 ms, set in `lighthouserc.json`.

## Checks

- `npx tsc --noEmit`, `npm run lint`: clean. `npm test`: 114 files, 1055 tests. Hydration tests prerender each demo with its blueprint `inert` and no live control, and keep the heading node when the widget mounts.
- `npm run build`, `size:check` (js 1167, css 764 bytes of gzip left), `chunks:check` (no frame or blueprint in the entry, 62 lazy chunks within their limits), `prerender:check` (26 routes, 0 problems).
- **Blueprint against widget:** each demo's stage measured with the widget's chunk held back and again live, at 17 widths from 320 to 1920 px, in English and Russian: the same height at every width after four fixes (see RETRO).
- **`motion:check`**, 256 readings, 0 failures, on 320, 375, 1024 and 1440 px, reduced motion on and off: `/`, `/ru/` and the ten demo paths plain (96); the ten demo paths with every `Widget-` chunk held 3 s (80); and each demo's own chunk held 3 s, one demo at a time (5 × 16). Every held chunk was held at the first read. No shift when a demo arrives; under reduced motion the swap moves a word by under 0.0005 on OmniGrid and Merch.
- `ecc:react-reviewer`: no critical or high findings; what was taken and what wasn't is in the PR.

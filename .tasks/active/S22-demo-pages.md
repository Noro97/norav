# S22: Demo pages

**Status:** in progress, 2026-12-12.
**Origin:** `docs/plan/prompts/S22-demo-pages.md`, started by S21's session (D24).
**Branch:** `claude/busy-rosalind-1a139d`, from `main` at 5331258 (PR #190 merged).
**Production at the start:** 48 migrations, version 40 (`api/health`).

## What's being done

1. Lighthouse, mobile preset, median of 3, on `/work/proof` and the four `/demos/*`, on `site-built` and live, with each page's LCP element.
2. A blueprint per widget: its frame, panels and controls in SVG at the widget's final size at each breakpoint, in the prerendered HTML, `aria-hidden`. The widget fades in over it; gentle, it appears without the fade.
3. A widget below the first screen mounts within a screen of the viewport; one in the first screen mounts as today.
4. `/work/proof`'s LCP from prerendered content, proven with the widget's chunk held back.
5. `/work/proof` in Lighthouse CI, with an LCP limit from CI's median plus a margin, no higher than 1.5 s.

## How it'll be verified

- Unit tests first for the blueprints and the mount rule; `tsc`, lint, tests, build, `size:check`, `chunks:check`, `prerender:check`.
- `motion:check` on the five pages, plain and with each widget's chunk held back, reduced motion on and off, English and Russian.
- Lighthouse before and after, on `site-built` and live.

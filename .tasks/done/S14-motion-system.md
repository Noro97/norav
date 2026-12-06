# S14: Motion system

**Status:** in progress, 2026-12-05.
**Origin:** `docs/plan/prompts/S14-motion-system.md`, started by S13 (D24).
**Branch:** `claude/xenodochial-albattani-c3777f`, rebased on `main` at 4d2cb18 (S13, PR #169).
**Production:** 44 migrations, version 36. Nothing here runs on production or changes what's published.

## What's being done

1. Motion tokens in `packages/design-tokens`, generated like the colours, replacing hand-typed copies.
2. `src/motion/`: `canRunHeavy()`, `useMotionPreference()`, `Enhance`, with the motion modules in `src/motion/lazy/`.
3. A Motion section in `docs/DESIGN_SYSTEM.md`.
4. A dead-class test for every class in `src/`.
5. The hero drawing, "Systems under the interface".
6. Proof that it costs nothing: LCP, Lighthouse, budgets, widths, reduced motion, languages, a held chunk.
7. A `motion-check` skill, recorded in `SOURCES.md`, with the same steps in `DESIGN_SYSTEM.md`.

## How it'll be verified

- `tsc`, lint, tests, the Vercel-like build, `size:check`, `chunks:check`, `prerender:check`.
- Unit tests: `canRunHeavy()` on a fake navigator, `Enhance`'s hydration, its schedule and its gentle mode, the tokens' generated files, the dead-class test.
- Headless Chrome on `site-built` at 1440, 1024, 375 and 320 px, reduced motion on and off, `/` and `/ru/`, with the motion chunk held back by a delay proxy, and an empty console.
- Local Lighthouse on `/` and `/ru/` against S13's baseline, and Lighthouse CI's limits on the PR.
- `review-animations` on the hero.

## Progress

- Rebased on 4d2cb18. `npm ci` done. `api/health`: 44 migrations, version 36, published 2026-12-04 16:57 UTC.

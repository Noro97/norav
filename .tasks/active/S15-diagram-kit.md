# S15: Diagram kit and the publish pipeline

**Status:** in progress, 2026-12-06.
**Origin:** `docs/plan/prompts/S15-diagram-kit.md`. S14 couldn't start it at 93% of the weekly limit (D24's 85% rule), so the owner started it.
**Branch:** `claude/quirky-wilson-640326`, from `main` at 95bc9f0 (S14, PR #170).
**Production at the start:** 44 migrations, version 36, published 2026-12-04 16:57 UTC.

## What's being done

1. The kit in `src/diagrams/`: `Node`, `Edge`, `Packet` and `Diagram`, SVG drawn from a data description, two layouts in the HTML, a `figure` with a `figcaption` and a hidden ordered list of steps.
2. The publish pipeline's labels, EN and RU, in its own module in the diagrams chunk.
3. The pipeline diagram, with "Publish", "CMS down" and "Invalid block" through `Enhance`, and step buttons in the gentle form.
4. `case_study` gains `diagram` and `diagramCaption`; `CaseStudy` places the diagram after the problem.
5. The code PR, which renders correctly with version 36.
6. Migration 0045, the owner's copy review (G3), the publish and the snapshot PR.
7. S14's post-merge figures from PR #170 into `STATE.md`, and "about 100 bytes" corrected to about 150.

## How it'll be verified

- `tsc`, lint, tests, the Vercel-like build, `size:check`, `chunks:check`, `prerender:check`, the CMS and schema tests and builds.
- Tests first for the kit, the motion's full and gentle forms, the schema and `CaseStudy` with and without the field.
- `npm run motion:check` on `/work/norav` and `/ru/work/norav` at 1440, 768, 375 and 320 px, reduced motion on and off, with the diagrams chunk held 3 s and without.
- Russian labels at 320 and 375 px; `review-animations`, `/ecc:code-review`, `/ecc:react-review`, and `ecc:security-reviewer` for the migration.

## Audit, 2026-12-07

The session stopped on 2026-12-06 at about 20:34 with its work uncommitted in `.claude/worktrees/quirky-wilson-640326`. An audit session saved it as 1253b53 on this branch, removed every worktree and pulled the main checkout to 95bc9f0. The branch isn't pushed and has no PR.

**Where it stands.** Items 1 and 7 are mostly done, item 4's schema half is done, and items 2, 3, 5 and 6 haven't started: no labels module, no motion module, no registry, nothing in `CaseStudy`, no 0045.

**Red on the branch** (temporary copy, `main`'s `node_modules`):
- `tsc`: 10 errors, every one `.at()`. `tsconfig.json` has `lib: ES2020`, and nothing on `main` uses `.at()`. Use `[length - 1]` or a small helper, or raise `lib` on purpose.
- `vitest`: 641 of 643. Two fail in `Diagram.test.tsx`: "is a figure, captioned" finds no figure by that name, and "draws both layouts" fails a `toHaveClass`. Lint is clean.

**Review findings to fold in** (`ecc:code-reviewer`, `ecc:react-reviewer`):
- Give `diagramCaption` a default of `''`. `mergeLocale` walks the English row's keys only, so a caption typed only in the Russian tab is dropped at publish.
- Write the motion's contract into `MotionHandle`: `stop()` clears `data-ready` and `data-pending`, and `start` plays a pending press once. `Enhance` reruns on a mode change and in StrictMode.
- Both SVGs carry the same `data-*` hooks, and the wide one is `display: none` below 768 px. The motion and `motion-check.mjs` (it reads the first `svg[data-drawing]`) must pick the visible layout.
- Before the motion arrives the buttons look live and do nothing. Mark them inert until `data-ready`, and announce a press's outcome from React until then.
- Name the hidden step list (`aria-labelledby` the caption), and fail on a missing label instead of `?? ''`.
- A spec-integrity test: no empty zone, every placed id exists, a `refused` run ends on a node.
- Russian labels in fixed-width SVG boxes: test the fit at 320 px.

**Planner's changes to the order** (`ecc:planner`):
- 0045 goes in the code PR, because `migrate` runs from `main`, so the copy review (G3) comes before that merge.
- `diagram` goes in the English row only (`localized: false`), and the caption in both.
- `CaseStudy` is already lazy, so it imports the diagram statically.

**Live LCP on 2026-12-07**, `measure:live`, two runs: `/` 1.06 and 1.03 s, `/ru/` 1.05 and 0.97 s, against the 1.0 s line. Find out why before S15 adds to `/work/norav`. A first suspect is `SystemsStack`'s chunk, which `/` fetches at every width.

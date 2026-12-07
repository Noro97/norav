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

# S15: Diagram kit and the publish pipeline

**Status:** done, 2026-12-08. PR #172 merged as 259d654; 0045 on production; version 37 live; the snapshot PR bakes it.
**Origin:** `docs/plan/prompts/S15-diagram-kit.md`. S14 couldn't start it at 93% of the weekly limit (D24's 85% rule), so the owner started it.
**Branch:** `claude/s15-diagram-kit`. It began as `claude/quirky-wilson-640326` from `main` at 95bc9f0 (S14, PR #170) and was rebased onto 1701bdf (PR #171) on 2026-12-08. The old name's remote still holds the audit's two commits from before the rebase, and nothing else.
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

Answered by PR #171 on 2026-12-08: it wasn't `SystemsStack`. The first paint waited on the stylesheet request, and Lighthouse's estimate waited on whatever finished beside it (`.tasks/done/home-lcp.md`). Text pages now carry the stylesheet in their head, `/work/norav` included, so every class S15 adds lands in that head. After the merge production read `/` at 1.01 and 0.97 s, `/ru/` at 0.99 and 0.99.

Every finding above is folded in, as "Built" and "Decided" below say, except one the React review reversed.

## Built, 2026-12-07 and 08

1. **The kit**, `src/diagrams/kit/`. A diagram is data (`types.ts`): nodes placed on a grid for each layout, zones around the systems they run in, edges, and the runs its buttons send through it. `layout.ts` works out boxes and square lines, with `last()` in place of `.at()` under `lib: ES2020`. `parts.tsx` draws them. `Diagram.tsx` renders a `figure` named by its caption, a hidden list of the steps under their systems, both layouts, a button for each run and a live region. A word missing in either language fails the prerender.
2. **The publish pipeline**, `src/diagrams/publish-pipeline/`: eight steps in CMS, Build and Page, and three runs, Publish, CMS down and Invalid block. Its words, EN and RU, are in `labels.ts`, taken from the published copy where it has them. `registry.ts` joins each id to its spec and words; `registry.test.ts` checks each spec and both languages.
3. **The motion**, `kit/motion.ts`, one module for every diagram, in the chunk `diagrams-motion-*`. In full a packet travels each leg in `base`, lights each stop as it lands, ends a refused or lost run on a cross, and says the outcome as the run ends. In the gentle form each press lights the next stop over `quick` and says its name. A press before the module arrives is said at once and played once, quietly, when it starts; `stop` hands back a press it hasn't played.
4. **The page.** `CaseStudy` draws `SystemDiagram` after the problem when its row names a diagram. `diagramCaption` defaults to `''`, so a caption typed only in Russian survives `mergeLocale`.
5. **0045**, in this PR, written as a draft: the English row of `/work/norav`'s case study names `publish-pipeline`, and both rows get a caption, each field only where it is unset.
6. **`motion:check`** names the drawing shown and its layout, and fails a label wider than its box, measured once the web fonts are in.
7. **Docs.** "Diagrams" and "Checking motion" in `docs/DESIGN_SYSTEM.md`. S16's prompt puts 0046 in its code PR and the copy review before that merge, as here.

## Decided

- The diagram's motion lives with the kit, not in `src/motion/lazy/`: one module runs every diagram from its spec, and its chunk falls under the diagrams budget, 12 KB gzip.
- The hidden list isn't named by the caption, which reverses the audit's finding. The figure already carries that name, and the list repeating it made a screen reader read the caption three times. The list puts each step under the system it runs in instead, so the architecture the drawing shows is in it too.
- The buttons stay live before the motion arrives, rather than inert: a press says its outcome at once and is played once the motion starts.
- In full, the outcome is said as the run ends, with what the eye sees, and the live region is emptied as a run starts, so a second run of the same is said again.

## Verified

- `tsc`, lint, 700 tests in 84 files; `npm --prefix db test`, 255 checks; the CMS's typecheck, 165 tests and build, after `npm --prefix cms ci`.
- The Vercel-like build, with version 36: the entry 103.3 of 104.6 KB gzip, 1,292 bytes left on this Mac; the stylesheet in the head 15.5 of 17.0 KB gzip, 1,506 left; `diagrams-motion` 2.0 of 12 KB gzip; `prerender:check` 26 routes, 0 problems.
- **Version 36 renders as before**: no drawing in the prerender, and `motion:check` on `/work/norav`, `/ru/work/norav` and `/work/proof` at 1440, 768, 375 and 320 px, reduced motion on and off, is ok on every line.
- **With 0045's content** patched into the snapshots for a local build: the drawing is in both pages' prerender, and `motion:check` is ok on every line, plain and with `--hold /assets/diagrams- --hold-ms 3000`. Wide from 768 px, narrow below; no label past its box; the shifts match version 36's to the digit: `/work/norav` 0.0033 at 1440, 0.0060 at 768, 0.0136 at 375, 0.0131 at 320, `/ru/work/norav` 0.0028 and 0.0045, none at 375 and 320. At 375 and 320 the chunk isn't fetched, because the drawing is further down than `Enhance` looks.
- In Chrome before the rebase: Publish ends with Swap lit; Invalid block ends on a cross at Validate; at 375 px in Russian «CMS упала» dims the CMS, crosses the lost request and lights «Первая отрисовка»; a press before the chunk came was said and then played once.
- Contrast on the published background, #010123: zone labels at 50% ink 5.26:1, the caption at 60% 7.29:1, the buttons at 70% 9.79:1.
- Reviews: `ecc:code-reviewer`, `ecc:react-reviewer` and `ecc:security-reviewer` found nothing critical or high. Fixed from them: the English caption in 0045 is guarded on its own; `start` is 45 lines, with each form in its own function; a live press replaces one made before the chunk came; `stop` hands back a press it hasn't played; the list and the live region as above; tests for hydration, a figure with no caption, start-stop-start, the wide layout, each leg's end, and a gentle press made early.
- Left as they are: a resize across 768 px during a run lets it finish in the drawing now hidden, and the next press uses the one shown; without script the buttons do nothing, and the caption and the list still tell the system. Coverage isn't measured, because `@vitest/coverage-v8` isn't a dependency. `review-animations` isn't installed on this machine.

## The copy, approved (G3)

The owner approved every item as recommended on 2026-12-08, so nothing changed. New words, in `src/diagrams/publish-pipeline/labels.ts` and `db/migrations/0045_the_publish_pipeline_diagram.sql`. The step names come from the published copy.

| Item | English | Russian |
| --- | --- | --- |
| Caption | How a publish reaches the page | Как публикация попадает на страницу |
| Button | Publish | Опубликовать |
| Button | CMS down | CMS упала |
| Button | Invalid block | Неверный блок |
| After Publish | Published, baked into the build and prerendered. Once the page is idle, it asks the CMS for a checksum and swaps in the newer content. | Опубликовано, запечено в сборку и пререндерено. Когда страница простаивает, она спрашивает у CMS контрольную сумму и подменяет контент на новый. |
| After CMS down | The CMS is down, and the page still paints: the first paint makes no request to the CMS. | CMS упала, а страница всё равно отрисовывается: первая отрисовка не делает ни одного запроса к CMS. |
| After Invalid block | Validation refuses the block, so a page that would render broken can't be published. | Проверка отклоняет блок, поэтому страницу, которая отрисуется сломанной, опубликовать нельзя. |
| Steps | Edit, Validate, Publication vN, Bake, Prerender, First paint, Idle checksum, Swap | Правка, Проверка, Публикация vN, Запекание, Пререндер, Первая отрисовка, Контрольная сумма, Подмена |
| Systems | CMS, Build, Page | CMS, Сборка, Страница |

## Published, 2026-12-08

- The owner approved the copy as recommended (G3), so PR #172 carried it unchanged. It merged as 259d654 at 15:38 UTC.
- Rollback point: version 36, checksum `ea094787cd37`, 44 migrations. Backup `~/Desktop/norav-content-2026-12-08.dump`, which goes to the Trash once the snapshot PR's deploy is checked.
- Rehearsal: the backup restored into a private Postgres, 0045 applied, and it wrote exactly the two `/work/norav` rows. The dry run showed 8 changes: `diagram` and the caption on `/work/norav` in each language, and an empty `diagramCaption` on `/work/nova-prism` and `/work/proof` in each, from the new default, which draws nothing. Checksum `e324074cfe01`.
- Production: 0045 applied, 45 migrations. The dry run matched the rehearsal's line for line, with the same checksum, and version 37 was released at 15:39 UTC with `rebuild: not_configured`.
- The snapshot PR bakes version 37. On its build `/work/norav` and `/ru/work/norav` prerender the drawing; `/work/proof` and `/work/nova-prism` have none; `motion:check` reads every line ok with the same shifts as before; the Russian content is 22.8 of 25 KB gzip.
- After PR #173's deploy, I checked signed out on norav.dev. At 1280 px the wide drawing shows; at an emulated 375 px the narrow one shows, in both languages. The labels fit their boxes, nothing scrolls sideways, the console has no errors, and a press says the outcome in each language. `measure:live`: `/` 0.98 s, `/ru/` 0.95 s. The backup went to the Trash.

## Left for later

- A resize across 768 px during a run, and buttons without script, as "Verified" says.
- `/` sits on D11's 1.0 s line live: 1.01 and 0.97 s after PR #171.

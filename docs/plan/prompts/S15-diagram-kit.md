# S15: Diagram kit and the publish pipeline

You're building the kit that draws systems in code, and its first diagram: how a publish reaches the page on `/work/norav`. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and `.tasks/done/S14-motion-system.md`
- `docs/plan/README.md`: D3, D5, D12, D15, D23, the Milestone 3 rules and the Definition of done
- `docs/plan/milestone-3.md`: "What it's made of" and the norav.dev row
- `docs/plan/runbook-publish.md`
- The published `/work/norav` in `src/content/snapshot.en.json` and `snapshot.ru.json`, and the post `/writing/baked-content`
- The Motion section of `docs/DESIGN_SYSTEM.md`, and `src/motion/`
- How a block type gains a field: `packages/content-schema/src/blocks/`, `src/components/sections/CaseStudy.tsx`, `db/migrations/0036_the_lab_on_the_home_page.sql` and its test in `db/tests/schema.test.mjs`

## 2. Where we are

- The three case studies tell their systems in text, with stills. Nothing draws them.
- `/work/norav`'s published copy already describes the pipeline: a publish validates every block against the registry, becomes an immutable publication with a checksum, is baked into the build and prerendered, and once the page is idle the browser compares checksums and swaps in newer content. A CMS outage can't break a deploy.
- S14 left `Enhance`, `canRunHeavy()`, `useMotionPreference()`, motion tokens and a 12 KB gzip budget for the diagrams chunk.
- The entry has about 1.2 KB of gzip left on CI (`STATE.md`, "Entry bundle, 2026-12-06, S14"). Read CI's `size:check` line, because a Mac's gzip reads about 150 bytes smaller (RETRO, 2026-12-06). `CaseStudy` is already lazy (`src/content/blocks.tsx`), so the kit's static form travels in its chunk, and nothing of the kit may reach the entry. `chunks:check` fails if `src/diagrams/` does.
- `Enhance` fetches a module only after `load`, near the viewport and on idle, and its `MotionHandle` has `play`, `pause` and `stop`. The diagram's buttons are in the static form, so decide what a press does before the module has arrived, and let `start` attach the buttons' listeners to the root it's given and remove them on `stop`. The global reduced-motion clamp doesn't reach Web Animations: the module's gentle form is its own, with a test that starts it with `mode: 'gentle'`.
- Russian content is at 22.7 of 25 KB gzip, so the diagram's labels can't live in the snapshot.

## 3. Goal and principles

- A reader who skims the case study understands the pipeline in ten seconds, and can make it fail the two ways the copy says it survives.
- The diagram is complete without motion: every node, label and arrow is in the prerendered HTML.
- Its words are the published copy's. The button labels and the caption are new, so they go through the one review.

## 4. Reference

- **ECC:** `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`, and `ecc:security-reviewer` for the migration.
- **Skills:** `emil-design-eng` and `animation-performance` before the motion; `accessibility` for the figure, its hidden step list and the buttons; `break-ui` with Russian labels at 320 px; `review-animations` on the result; the `motion-check` procedure from S14.

## 5. Rules

"Session rules" and "Milestone 3 rules" in `docs/plan/README.md` apply. Publishing is gates G2 and G3. Migrations are append-only, numbered after the highest in `db/migrations`.

## 6. Tasks in order

1. **The kit**, in `src/diagrams/`, tests first: `Node`, `Edge`, `Packet` and `Diagram`, drawn as SVG from a data description, coloured from tokens, rust only for the live state. Two layouts, horizontal from 768 px and vertical below, both in the HTML and switched by a media query, so nothing depends on JavaScript to fit. Each diagram is a `figure` with a `figcaption` and a visually hidden ordered list of its steps.
2. **Labels.** Each diagram's EN and RU labels live in its own module in the diagrams chunk, not in the snapshot. Every label traces to the published copy of its page.
3. **The pipeline**: Edit, Validate, Publication vN, Bake, Prerender, First paint, Idle checksum, Swap. Through `Enhance`: "Publish" sends a packet along the path; "CMS down" cuts the CMS and shows the page still drawing from what was baked; "Invalid block" stops the packet at Validate. Gentle: step buttons that move one step at a time, no travel. A button pressed from the keyboard does what a click does.
4. **The field.** `case_study` gains `diagram`, an optional enum of the diagram ids the kit knows, and `diagramCaption`, an optional translatable string. No default, so every existing row parses. `CaseStudy` places the diagram after the problem. Tests for the schema, the component with and without the field, and an unknown id rendering nothing.
5. **Check.** The `motion-check` procedure at 1440, 768, 375 and 320 px, reduced motion on and off, English and Russian, the diagrams chunk held back: `npm run motion:check -- --paths /work/norav,/ru/work/norav --widths 1440,768,375,320 --hold /assets/diagrams- --hold-ms 3000`, and once without the hold. Give the diagram's `svg` a `data-drawing` attribute, so each line reports whether it shows. Prerendered `/work/norav` holds the full static diagram. The diagrams chunk is inside its budget and the entry inside its own.
6. **Open the code PR** and merge it. It must render correctly with version 36, which has no `diagram` field.
7. **Migration 0045** sets `diagram` and `diagramCaption` on `/work/norav`'s case study in `en` and `ru`, with its test block. **Report to me and wait** for the copy review of the caption and the three button labels, shown on the finished page in both languages (G3).
8. **Publish** through `runbook-publish.md`: backup, rehearsal, the dry run read line by line, the migration, the release, the live check. Then the snapshot PR.

## 7. At the end

- Move the task file to `.tasks/done/`, with the approved copy. Update `STATE.md` (production, the decision) and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S16, edit `prompts/S16-queue-and-contract.md` in the code PR.
- After the snapshot PR merges, run `npm run measure:live` and record it.
- Start S16 as D24 says, with the line `Read docs/plan/prompts/S16-queue-and-contract.md and follow it.`

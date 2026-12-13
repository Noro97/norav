# S31: Case-study and demo pages

You're bringing the three case-study pages and the four demo pages into the new system. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and the previous session's file in `.tasks/done/`
- `docs/plan/README.md`: D5 as S24 recorded it, D11, the Milestone 3 and Milestone 4 rules and the Definition of done
- `docs/plan/milestone-4.md`, and `docs/DESIGN_SYSTEM.md` as S25 rewrote it
- `case_study` and the four demo blocks and their renderers, `src/components/sections/blueprints/`, `src/components/sections/demo/DemoFrame.tsx`, `lighthouserc.json`

## 2. Where we are

- Each demo has a blueprint while its code loads, measured in S22 at 17 widths from 320 to 1920 px to match its widget's height. NexusRoute's blueprint holds a picture of its map.
- `/work/proof` is in Lighthouse CI.
- The `label-mono` eyebrows left in sections are in `CaseStudy`, `CaseStudyDetail` and `DemoFrame`, which are S31's pages, and in `LabTeaser` (when its label is filled), `Testimonials` and `WorkIndex`'s rows. S30 put comp B's section heading and the line under it in `src/components/layout/section.ts` (`SECTION_HEADING`, `SECTION_INTRO`) and the two buttons in `src/components/ui/button.ts`; use them rather than another copy.
- A link can land on a section of another page, `/work#demos` (S30): the fragment is a block's anchor, which `BlockRenderer` writes as `data-section`, and `useScrollToTopOnNavigate` scrolls to it. A section with no top padding of its own lands 6rem down, under the menu.

## 3. Goal and principles

- The case-study pages and the demo pages in the new system.
- Every blueprint still matches its widget's height at the same widths, and the failure message still shows.

## 4. Reference

- **ECC and skills:** `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`. Skills: `impeccable`'s `critique.md`, `core-web-vitals`, `accessibility`, `emil-design-eng`.

## 5. Rules

"Session rules", "Milestone 3 rules" and "Milestone 4 rules" in `docs/plan/README.md` apply.

## 6. Tasks in order

1. **The case-study pages,** with their diagrams in the new palette.
2. **The widgets and blueprints** restyled together, and NexusRoute's map picture recaptured with `scripts/map-picture.mjs` if the map's look changed.
3. **Measure the blueprints** against the widgets at the 17 widths, with each widget's chunk held back.
4. **Check** `motion:check` both ways, both languages. Then the PR and the merge.

## 7. At the end

- Move the task file to `.tasks/done/`, with before-and-after numbers. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S32, edit `prompts/S32-sweep-close.md` in this PR.
- Start S32 as D24 says, with the line `Read docs/plan/prompts/S32-sweep-close.md and follow it.`

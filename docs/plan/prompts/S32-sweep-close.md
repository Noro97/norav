# S32: Sweep and close

You're sweeping the redesigned site, removing what the redesign left unused, and closing Milestone 4. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and the previous session's file in `.tasks/done/`
- `docs/plan/README.md`: D5 as S24 recorded it, D11, the Milestone 3 and Milestone 4 rules and the Definition of done
- `docs/plan/milestone-4.md`, and `docs/DESIGN_SYSTEM.md` as S25 rewrote it
- S23's sweep and its baselines in `.tasks/STATE.md` and `.tasks/done/S23-terminal-sweep-close.md`

## 2. Where we are

- The redesign touched every page from S25 to S31.
- Any block type that left every page waits here for step two of its removal.
- `work_index`'s `rows` layout is still the default, but since 0054 (S30) no published list draws it: the home page's case studies and `/work`'s are cards, `/work`'s demos tiles. Decide whether `rows` and its code go, and what a new list defaults to.
- `motion:check` reads a 0.05 shift on `/ru/contact` at 1024 px, the footer moving at about 40 ms, on `main` since S29 as well; the fallback faces move the field by only 1 px, so it is not a font swap. `/ru/about` reads 0.004 to 0.012 at 1024, 768 and 320 px, where the intro's Russian paragraph takes a third line in the fallback face (S30). S31 found the same on more Russian paragraphs: `/ru/work/norav`'s lead reads 0.011 at 1024 px and 0.007 at 1440 in its new measure, and `/ru/work/proof`'s at 375 px and `/ru/demos/filtergraph`'s at 412 take a line more in the fallback, as on `main`. The text face's Cyrillic fallback (96.2 % in `src/styles/fallback-fonts.css`) runs a little wide on these; retune it against every route's first screen, as S25 did, or record why not.
- A link to `//about` in post HTML would reach `history.pushState` as a protocol-relative address (`useRouterLinks`, from S20; S30's security review).
- `eslint.config.js` still has a block for `src/components/portfolio-kit/**`, which S30 deleted, and `design-system-lint.test.ts` tests it. `config-protection` refuses edits to that file, so the owner removes the block.
- S31 put the case-study and demo pages in comp B. What it left for the sweep:
  - The `label-mono` eyebrow still draws on `LabTeaser`, `Testimonials`, the work index's rows and the 404 page (`prerender-routes.test.ts` asserts it there).
  - OmniGrid's table: its column headers and rows are `div`s with a click handler, so a keyboard can't sort or open a shipment.
  - Four buttons are named by a glyph: MerchForge's `−` and `+`, and FilterGraph's `<` and `>` pages. Their accessible names are new words in two languages, so they wait for the owner (G3).
  - `ModalShell`'s default backdrop still blurs what is behind it (`backdrop-blur-md`), as does the shipment modal's; FilterGraph's checkout confetti is coral.

## 3. Goal and principles

- No page uses the old template, at 320 to 1920 px, in both languages, with and without reduced motion.
- Code for block types soft-deleted earlier is gone, now that publish has proved nothing places them.
- A baseline table beside S23's, and Milestone 4 marked done.

## 4. Reference

- **ECC and skills:** `verification-loop`, `/ecc:code-review`, `/ecc:harness-audit`. Skills: `impeccable`'s `critique.md` and `polish.md`, `web-quality-audit`, `accessibility`.

## 5. Rules

"Session rules", "Milestone 3 rules" and "Milestone 4 rules" in `docs/plan/README.md` apply.

## 6. Tasks in order

1. **Sweep** every route at 320 px, in Russian, and under reduced motion.
2. **Step two** of any block removal, two PRs if the registry changes as S23 did.
3. **Baselines:** Lighthouse on the CI routes, `measure:live`, the bundle numbers.
4. **Close the milestone** in `STATE.md`, and run `/ecc:harness-audit` and the auto-memory check that CLAUDE.md asks for at each milestone.

## 7. At the end

- Move the task file to `.tasks/done/`, with before-and-after numbers. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- After the merge, run `npm run measure:live` and record it, and report the milestone to the owner.

# S23: Terminal, sweep and close

You're finishing Milestone 3: a last touch to the terminal, removing the block types nothing uses, one sweep of every animated thing, the closing measurements, and the milestone's close. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and every Milestone 3 file in `.tasks/done/` (S13 to S22)
- `docs/plan/README.md`: the Milestone 3 rules, the Definition of done, and D17 on the terminal
- `docs/plan/milestone-3.md`: the Terminal row, improvement 9, and "How the milestone is checked"
- `src/components/sections/TerminalFooter.tsx`, `src/lib/terminal-commands.ts`, `src/i18n/__tests__/terminal-strings.test.ts`
- The removal rule in `CLAUDE.md`, and `docs/plan/runbook-publish.md`

## 2. Where we are

- The terminal is the footer's easter egg (D17). `ask` stays paused: don't raise it.
- Six registered block types sit on no published page: `capabilities`, `proof_detail`, `kit_process`, `kit_cta_banner`, `kit_compare_table` and `kit_tool_stack`. `testimonials` stays for D19.
- S13 recorded the baseline this session closes against.

## 3. Goal and principles

- The terminal powers on, and can print the publish pipeline S15 drew.
- What nothing uses is gone, safely.
- Every animated thing on the site passes one review with the same eyes, at the same widths, in both modes.
- The milestone closes with numbers beside S13's.

## 4. Reference

- **ECC:** `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`, `ecc:security-reviewer` for the migration, `ecc:refactor-cleaner` for the removal, and `/ecc:harness-audit` to close.
- **Skills:** `review-animations` across the site, `break-ui` on every Milestone 3 component, `accessibility`, `web-quality-audit` for the closing numbers, and the `motion-check` procedure.

## 5. Rules

"Session rules" and "Milestone 3 rules" in `docs/plan/README.md` apply. Publishing is gate G2. Removing a block type is two steps (`CLAUDE.md`). Anything else you find unused goes on a list for the owner, not into the diff (G4).

## 6. Tasks in order

1. **Terminal**, tests first: a 200 ms power-on when it opens, none under reduced motion; a `pipeline` command that prints S15's steps in ASCII, in English or Russian, from the diagram's own labels. `terminal-strings.test.ts` covers it.
2. **Removal, step one.** Migration, the next free number: soft-delete every row of the six types, in every locale, with its test block. Publish through the runbook. The dry run shows only those rows.
3. **Removal, step two.** Once that version is live, remove the six types from the registry, their components, their entries in `blocks.tsx`, and any style only they used. Publish validates every block against the registry, so this only merges after step one is live.
4. **Sweep.** `review-animations` on every Milestone 3 visual and every older animation still on the site, at 1440, 375 and 320 px, reduced motion on and off, English and Russian. Fix what it finds, or record why not. Include each demo arriving over its blueprint (S22): `motion:check` with `--hold-ms 3000 --hold Widget-` shows the blueprint for three seconds.
5. **Closing numbers.** Lighthouse on every route in `lighthouserc.json`, live LCP, entry and lazy chunk sizes, beside S13's baseline in `STATE.md`.
6. **Harness.** `/ecc:harness-audit`, and check every auto-memory entry against the code, with a dated correction for anything stale (`CLAUDE.md`).
7. Open the PRs in the order the removal needs, and merge them.

## 7. At the end

- Move the task file to `.tasks/done/`. In `STATE.md`, mark Milestone 3 done with its date and a short summary, and list the owner's open items. Promote any lesson `RETRO.md` now holds twice.
- Run `/ecc:learn-eval` and send each result to its home.
- Start no session. Report to the owner what Milestone 3 changed, the closing numbers against the baseline, what's left, and what you'd plan next.

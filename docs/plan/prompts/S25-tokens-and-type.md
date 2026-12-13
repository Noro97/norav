# S25: Tokens and type

You're turning the comp the owner picked in S24 into the design system: palette, type and spacing, in tokens, before any section changes. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and the previous session's file in `.tasks/done/`
- `docs/plan/README.md`: D5 as S24 recorded it, D11, the Milestone 3 and Milestone 4 rules and the Definition of done
- `docs/plan/milestone-4.md`, and `docs/DESIGN_SYSTEM.md` as S25 rewrote it
- `packages/design-tokens/` (`tokens.json` and its build), `src/styles/fallback-fonts.css`, `src/styles/cyrillic-fonts.css`, `db/migrations/0038_a_new_palette.sql`
- `src/styles/portfolio-kit*.css`, and the S24 task file with the pick and its token values

## 2. Where we are

- The kit stylesheet still holds rules for `about`, `brief`, `contact`, `field`, `palette` and `pricing`, from kit sections deleted before S23. Nothing renders them, and the owner approved deleting them (G4, 2026-12-13).
- CSS had 538 bytes of gzip left after the Inter fallback. The new type needs room.
- The theme lives in content since 0038, so a palette goes live through a migration and a publish.

## 3. Goal and principles

- One set of tokens for the chosen direction: palette, faces, type scale, spacing. Token names stay unless you record why they change, because published snapshots carry them.
- New faces self-hosted, each with a metric-matched fallback face, measured the way `Inter Fallback` was (`docs/DESIGN_SYSTEM.md`, "Fallback face").
- Every existing page still renders correctly under the new tokens, so the merge doesn't wait for the later sessions.

## 4. Reference

- **ECC and skills:** `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `ecc:security-reviewer` for the migration. Skills: `impeccable`'s `typeset.md` and `colorize.md`, `accessibility`, `core-web-vitals`.

## 5. Rules

"Session rules", "Milestone 3 rules" and "Milestone 4 rules" in `docs/plan/README.md` apply.

## 6. Tasks in order

1. **Delete the dead kit rules first,** and record the CSS bytes before and after.
2. **Tokens,** tests first, from the pick's values. Regenerate `tokens.css`.
3. **Faces and fallback faces.** Hold the new faces with `motion:check --hold <face> --hold-ms 3000` on every route at 320, 375 and 412 px: no shift when they arrive.
4. **Check every section** locally under the new palette, light or dark: contrast, image wells, the diagrams, the widgets, the terminal.
5. **The theme migration,** numbered after the highest in `db/migrations`, with its test block in `db/tests/schema.test.mjs`. Then the PR, the merge, and the publish through `docs/plan/runbook-publish.md` with its snapshot PR.
6. **Rewrite `docs/DESIGN_SYSTEM.md`** for the new system, and update D5 if a value moved.

## 7. At the end

- Move the task file to `.tasks/done/`, with before-and-after numbers. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- After the deploy, run `npm run measure:live` and record it.
- If what you found changes S26, edit `prompts/S26-shell.md` in this PR.
- Start S26 as D24 says, with the line `Read docs/plan/prompts/S26-shell.md and follow it.`

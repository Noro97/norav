# S30: Inner pages

You're bringing `/work`, `/about`, `/contact` and `/writing` into the new system. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and the previous session's file in `.tasks/done/`
- `docs/plan/README.md`: D5 as S24 recorded it, D11, the Milestone 3 and Milestone 4 rules and the Definition of done
- `docs/plan/milestone-4.md`, and `docs/DESIGN_SYSTEM.md` as S25 rewrote it
- The blocks those pages place, in `src/content/snapshot.en.json`, and their renderers

## 2. Where we are

- `/about` holds the photo, the role time axis, the stack that lights its roles and the FAQ. Its photo is the LCP at 2.85 s locally. Its `experience` block is the full timeline, which S29 left as it was: only the home page's compact form became comp B's columns (`experience/RoleColumns.tsx`).
- `/contact` is already comp B's coral field: S29 rebuilt `ContactCTA`, which the home page and `/contact` share. Check the page around it, not the field.
- `/work`'s two lists still draw as rows. The home page's line under the case studies links to `/work` (D4), which opens at its top: sections have no `id`, and the router scrolls every new page to its top, so a `/work#demos` link wouldn't land.
- `ArrowLink` (`src/components/ui/`) is comp B's coral line with the arrow, for any "see the rest" link.
- `/writing` holds one post.

## 3. Goal and principles

- Each page in the new system, with nothing of the old template left.
- `/about`'s LCP no worse than today, and its time axis and stack behaviour unchanged.

## 4. Reference

- **ECC and skills:** `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`. Skills: `impeccable`'s `critique.md` and `layout.md`, `accessibility`, `core-web-vitals`.

## 5. Rules

"Session rules", "Milestone 3 rules" and "Milestone 4 rules" in `docs/plan/README.md` apply.

## 6. Tasks in order

1. **Measure first** on the four pages, `site-built` and live.
2. **Each page** in the new system, tests first for any behaviour that moves.
3. **Copy review** if any page gains words.
4. **Check** `motion:check` both ways, both languages. Then the PR, the merge, and a migration and publish if content changed.

## 7. At the end

- Move the task file to `.tasks/done/`, with before-and-after numbers. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S31, edit `prompts/S31-case-and-demo-pages.md` in this PR.
- Start S31 as D24 says, with the line `Read docs/plan/prompts/S31-case-and-demo-pages.md and follow it.`

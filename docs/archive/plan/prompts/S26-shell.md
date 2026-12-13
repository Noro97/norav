# S26: The shell

You're rebuilding what every page shares: the page grid, the nav, the footer and the terminal, and moving the Lab teaser into the footer. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and the previous session's file in `.tasks/done/`
- `docs/plan/README.md`: D5 as S24 recorded it, D11, the Milestone 3 and Milestone 4 rules and the Definition of done
- `docs/plan/milestone-4.md`, and `docs/DESIGN_SYSTEM.md` as S25 rewrote it
- `src/components/` for the nav, the footer, `terminal_footer` and `site_footer`, `src/App.tsx`, `src/content/address.ts`, `vercel.json`, `scripts/prerender.mjs`

## 2. Where we are

- The footer's content is the published page `site`. A direct load of `/site` already redirects home (`vercel.json`), but the router still resolves `site` as a page.
- On the desktop home page the Lab teaser leaves about 600 px of empty space.
- The terminal footer powers on and prints `pipeline` since S23. It stays, restyled (D17).
- S25 left the page width alone: `--container-content` is still 1280px in `src/index.css`, and comp B's content runs to 1440.
- 700 has no class. `eslint.config.js` names four weights and refuses `font-bold`, the config-protection hook keeps sessions out of that file, and `font-black` is 800. Comp B sets H2 and H3 at 700: either a heading size carries its own weight (a `--text-heading-large--font-weight` token, the weight class dropped from the component), or the owner adds `font-bold` to the lint. Decide it here, before S27 needs it for buttons.
- Measures are in em, never ch, because a ch box narrows while the fallback face stands in and rewraps when the face arrives ("Typography" in `docs/DESIGN_SYSTEM.md` has the ratios). After any change to first-screen copy or layout, compare the first screens in both faces at 320, 375 and 412 px and hold the faces with `motion:check --hold sofia --hold-ms 3000`.
- `site-built` on port 4173 may be another session's. A copy of its entry in `.claude/launch.json` on a free port, left uncommitted, serves this worktree's `dist`.

## 3. Goal and principles

- A page grid that uses the width at 1440 px and up, and holds at 320 px.
- The nav and the footer in the new system, with the Lab as a link and a small static poster in the footer, not a section on the home page.
- The router and the prerender agree with `vercel.json`: `site` is never a page.

## 4. Reference

- **ECC and skills:** `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`. Skills: `impeccable`'s `layout.md`, `accessibility`, `emil-design-eng`.

## 5. Rules

"Session rules", "Milestone 3 rules" and "Milestone 4 rules" in `docs/plan/README.md` apply.

## 6. Tasks in order

1. **The grid,** in tokens and one layout primitive, tests first.
2. **The nav and the footer.** Keyboard and screen-reader use as today.
3. **The terminal,** restyled, with its power-on and `pipeline` unchanged.
4. **The Lab teaser** moves to the footer: move its row by migration, rather than removing the type.
5. **`/site`:** a test that the router renders NotFound for it, and the prerender skips it.
6. **Check** `motion:check` plain and with `--hold-ms 3000` on every route, both languages. Then the PR, the merge, the migration and the publish.

## 7. At the end

- Move the task file to `.tasks/done/`, with before-and-after numbers. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- After the deploy, run `npm run measure:live` and record it.
- If what you found changes S27, edit `prompts/S27-home-hero.md` in this PR.
- Start S27 as D24 says, with the line `Read docs/plan/prompts/S27-home-hero.md and follow it.`

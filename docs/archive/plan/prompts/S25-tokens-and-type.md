# S25: Tokens and type

You're turning the comp the owner picked in S24 into the design system: palette, type and spacing, in tokens, before any section changes. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and the previous session's file in `.tasks/done/`
- `docs/plan/README.md`: D5 as S24 recorded it, D11, the Milestone 3 and Milestone 4 rules and the Definition of done
- `docs/plan/milestone-4.md`, and `docs/DESIGN_SYSTEM.md` as S25 rewrote it
- `packages/design-tokens/` (`tokens.json` and its build), `src/styles/fallback-fonts.css`, `src/styles/cyrillic-fonts.css`, `db/migrations/0038_a_new_palette.sql`
- `src/styles/portfolio-kit*.css`, `packages/content-schema/src/theme.ts` (`deriveThemeTokens`), and `.tasks/done/S24-comps.md`
- Comp B itself, on the branch `claude/s24-comps` (PR #198): `public/comps/b/index.html`, `b/b.css` and the screenshots `public/comps/shots/b-*`. Read them with `git show origin/claude/s24-comps:<path>`

## 2. Where we are

- The kit stylesheet still holds rules for `about`, `brief`, `contact`, `field`, `palette` and `pricing`, from kit sections deleted before S23. Nothing renders them, and the owner approved deleting them (G4, 2026-12-13).
- CSS had 538 bytes of gzip left after the Inter fallback. The new type needs room.
- The theme lives in content since 0038, so a palette goes live through a migration and a publish.
- The owner picked comp B, "Night portrait" (D5): dark, the photo's own ground, one coral for actions, Sofia Sans Extra Condensed, Sofia Sans and JetBrains Mono. Its values are below.
- The theme takes three colours (`accent`, `secondary`, `background`) and `deriveThemeTokens` makes the rest, which won't give comp B as it stands:
  - Text is fixed at `#e0e0e0` and muted text at `#888888` on any dark ground. Comp B's ink is `#F1EEE8` and its secondary ink `#A7ABB8`.
  - The label on the accent is white below a luminance of 0.4. Coral's is 0.321, so the buttons would get white on coral, 2.83:1, under AA. Comp B sets the ground on coral, 6.55:1.
  - Cards are the ground lifted by 0.008. Comp B's raised surface is `#171C2A`.

### Comp B's values

Measured from `b.css` on `claude/s24-comps`. Ratios are WCAG 2, computed from the hex values.

| Role | Value | Contrast |
| --- | --- | --- |
| Ground (theme `background`) | `#0F131E`, sampled from the photo's edges | |
| Raised: case panel, terminal | `#171C2A` | |
| Ink | `#F1EEE8` | 16.02 on the ground, 14.67 on raised |
| Secondary ink | `#A7ABB8` | 8.09 on the ground, 7.41 on raised |
| Coral, actions only (theme `accent`) | `#FF6A4D`, hover `#FF8A70` | 6.55 on the ground, 6.00 on raised |
| Label on coral | the ground, `#0F131E` | 6.55 |
| Open-to-work dot (theme `secondary`, live states) | `#6FD08C` | 9.78 on the ground |
| Hairline on dark | `rgba(241, 238, 232, 0.08)`; quiet button edge at 0.4 | |
| Focus ring | 2 px coral, 3 px offset; the ground's colour on the coral band | |

| Type | Face and weight | Size / line height |
| --- | --- | --- |
| Name | Sofia Sans Extra Condensed 800, uppercase | `clamp(4.25rem, 10.5vw, 10rem)` / 0.84; phone `clamp(3.5rem, 19.5vw, 5.5rem)` |
| H1 | Sofia Sans Extra Condensed 600, second line in coral | `clamp(2.25rem, 3.6vw, 3.5rem)` / 1, at most 18 ch |
| H2 | Sofia Sans Extra Condensed 700 | `clamp(2.5rem, 5vw, 4.5rem)` / 0.95 |
| H3 on the case panel | Sofia Sans Extra Condensed 700 | `clamp(2.25rem, 3.4vw, 3rem)` / 0.95 |
| Company names | Sofia Sans Extra Condensed 800, uppercase | `clamp(2.5rem, 4.2vw, 3.75rem)` / 0.9; the role under it in Sofia Sans 600, 1.25rem |
| Body | Sofia Sans 400 | 1.125rem / 1.6, letter-spacing 0.005em, at most 46 ch for the lede |
| Role, buttons, nav | Sofia Sans 600, 700, 500 | 1.125rem, 1rem, 1rem |
| Data: dates, sources, stack, clock, terminal | JetBrains Mono 400 to 500 | 0.8125 to 0.875rem / 1.5 to 1.65 |

Layout: side margins `clamp(20px, 5vw, 80px)`, content at most 1440 px, sections `clamp(80px, 10vw, 160px)` apart, 6 px radius on buttons and 10 px on panels and screenshots, 50 px button height. The comp used `@fontsource-variable` 5.3.1 (Latin 40 KB and Cyrillic 25 KB per face); the site loads static cuts from `@fontsource`, so compare the bytes of the static weights before choosing.

From comp A, the owner borrowed the four numbers as one sentence, each source beside its number (S29 builds it). Not a row of large figures.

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
2. **Tokens,** tests first, from the pick's values. Regenerate `tokens.css`. Change `deriveThemeTokens` so the three theme colours give the table above: the ink and secondary ink, the raised surface, and a label on the accent that passes AA. Test it with the pick's three colours and with today's.
3. **Faces and fallback faces.** Hold the new faces with `motion:check --hold <face> --hold-ms 3000` on every route at 320, 375 and 412 px: no shift when they arrive.
4. **Check every section** locally under the new palette, light or dark: contrast, image wells, the diagrams, the widgets, the terminal.
5. **The theme migration,** numbered after the highest in `db/migrations`, with its test block in `db/tests/schema.test.mjs`. Then the PR, the merge, and the publish through `docs/plan/runbook-publish.md` with its snapshot PR.
6. **Rewrite `docs/DESIGN_SYSTEM.md`** for the new system, and update D5 if a value moved.

## 7. At the end

- Move the task file to `.tasks/done/`, with before-and-after numbers. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- After the deploy, run `npm run measure:live` and record it.
- If what you found changes S26, edit `prompts/S26-shell.md` in this PR.
- Once this session's PRs have merged, delete the branch `claude/s24-comps` on GitHub. PR #198 keeps its commit and screenshots readable.
- Start S26 as D24 says, with the line `Read docs/plan/prompts/S26-shell.md and follow it.`

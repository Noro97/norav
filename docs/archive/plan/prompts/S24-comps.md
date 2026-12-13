# S24: Three comps

You're making three first screens of the home page in three different directions, so the owner can pick the look of Milestone 4. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`
- `docs/plan/README.md`: the Goal, D2, D4, D5, D11, D14, D15, the Milestone 3 and Milestone 4 rules
- `docs/plan/milestone-4.md`: the audit, the principles and "The home page as a business card"
- `docs/DESIGN_SYSTEM.md`, `packages/design-tokens/tokens.json`, `src/styles/fallback-fonts.css`
- The home page's published content in `src/content/snapshot.en.json` and `snapshot.ru.json`
- `.claude/skills/impeccable/reference/`: `new-work.md`, `new-work-world.md`, `new-work-comp.md`, `typeset.md`, `layout.md`, `critique.md`, `craft-floor.md`. Also `frontend-design` and `apple-design`

## 2. Where we are

- Every section uses one template: a mono label, a huge black heading, rows split by hairlines. That's the anti-reference.
- The palette is green `#338316` on navy `#010123`, with rust `#C32C14` for live states. The faces are Inter, Inter Tight 900 and JetBrains Mono. All of that is open now (D5).
- The photo is `public/assets/img/norayr-avetisyan.webp`, used on `/about`, where it's the LCP at 2.85 s locally.
- Real screenshots exist for two case studies: `public/assets/case-studies/norav/validation-v1.webp` and `nova-prism/{landing,trading,positions-poster}-v1.webp`. Proof App has none, only its drawn judging-queue diagram (`src/diagrams/specs.ts`).

## 3. Goal and principles

- Three directions that differ in layout and type, not only in colour. One of them is light.
- Each comp is the home page's business card: everything in "The home page as a business card", at its real size, with real copy.
- The owner picks one, says what to borrow from the others, and confirms the faces. The pick goes into D5.

## 4. Reference

- **ECC:** `ecc:planner` for the three directions, `/ecc:code-review` on the comps branch.
- **Skills:** `impeccable`'s playbooks read as text (its launcher downloads a binary, so it isn't run), `frontend-design`, `apple-design`, `web-design-guidelines`, `accessibility`. The `grilling` skill for the pick.

## 5. Rules

"Session rules", "Milestone 3 rules" and "Milestone 4 rules" in `docs/plan/README.md` apply. Nothing runs on production, and nothing in `src/` or `cms/` changes. The comps branch is the one exception to "one session, one PR": it never merges.

## 6. Tasks in order

1. **Directions on paper first.** For each: a name, the palette with computed contrast ratios, the faces (self-hosted, with their licences), the layout rule, and how it uses the photo and the screenshots. Starting points, which you may replace: a light editorial direction; a dark, tool-like direction led by mono type; a bold colour field with oversized type.
2. **Build the comps** on the branch `claude/s24-comps`, as static pages `public/comps/{a,b,c}/index.html` with one stylesheet each. Each shows:
   - the nav;
   - the hero: name, role, the H1, the one line, the photo, two buttons, the open-to-work status;
   - one full-width case-study card with a real screenshot;
   - the four numbers, the three latest roles with the link, the contact block;
   - the terminal footer, restyled;
   - a type specimen and the swatches with their contrast ratios;
   - a note on which element is the LCP, and how the photo is sized and placed to stay within D11.
3. **Look at them** at 1440, 1024, 375 and 320 px, in English and with the Russian hero, on `site-built`. Fix what one look shows before the next.
4. **Show the owner.** Open a draft PR titled "S24 comps, do not merge", with no label and no Auto-fix. Send the screenshots in the chat. Add the branch's Vercel preview link only if it opens without signing in.
5. **The pick,** in one grilling round: which comp, what to borrow, the faces. Wait for the answer.
6. **Record it.** A docs-only PR from `main`: D5 names the pick, its palette and its faces; the S25 prompt gets the token values. It merges with `merge-when-green`. Close the comps PR, and keep its branch until S25 closes.

## 7. At the end

- Move the task file to `.tasks/done/`, with the three directions, the screenshots' paths and the pick. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- Edit `prompts/S25-tokens-and-type.md` in the docs PR with what the pick decided.
- Start S25 as D24 says, with the line `Read docs/plan/prompts/S25-tokens-and-type.md and follow it.`

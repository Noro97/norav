# S29: Numbers, roles and contact

You're finishing the home page: the four numbers, the three latest roles and contact, and moving the live demos to `/work`. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and the previous session's file in `.tasks/done/`
- `docs/plan/README.md`: D5 as S24 recorded it, D11, the Milestone 3 and Milestone 4 rules and the Definition of done
- `docs/plan/milestone-4.md`, and `docs/DESIGN_SYSTEM.md` as S25 rewrote it
- `impact_strip`, `experience`, `contact_cta` and `work_index` in `packages/content-schema` and their renderers, the home page in `src/content/snapshot.en.json`

## 2. Where we are

- The home page places `work_index` twice: the case studies, as cards since S28's version 44, and the live demos. `/work` already lists both, as rows, under the same two anchors, `case-studies` and `demos`. So a migration that takes the demos off the home page joins `pages.slug = 'home'`, as 0052 does, and its test checks that `/work`'s list is left as it was.
- The home page's `experience` lists every role.
- Publish validates a block's content and passes its settings through as saved, so a new setting reaches the site even when it's missing or wrong. Read it with a fallback, as the site draws `work_index` as rows for any `layout` but `cards`.
- After S28, the entry has about 800 bytes of gzip left on CI and the stylesheet about 560.

## 3. Goal and principles

- The numbers final from the first frame, the three latest roles with a link to `/about`, and contact, in the new system.
- The demos leave the home page, which keeps one line that links to them on `/work` (D4). That line is new copy, in English and Russian, reviewed once (D23).

## 4. Reference

- **ECC and skills:** `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`, the `grilling` skill for the copy review. Skills: `impeccable`'s `layout.md`, `accessibility`.

## 5. Rules

"Session rules", "Milestone 3 rules" and "Milestone 4 rules" in `docs/plan/README.md` apply.

## 6. Tasks in order

1. **Three roles** in the home page's `experience`: through an optional limit setting if the block has none, tests first.
2. **The numbers, roles and contact** in the new system.
3. **The demos' row** leaves the home page by migration, and the new line takes its place.
4. **Copy review** of the line on the finished pages, before the publish.
5. **Check** `motion:check` both ways, both languages, 320 px. Then the PR, the merge, the migration and the publish.

## 7. At the end

- Move the task file to `.tasks/done/`, with before-and-after numbers. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- After the deploy, run `npm run measure:live` and record it.
- If what you found changes S30, edit `prompts/S30-inner-pages.md` in this PR.
- Start S30 as D24 says, with the line `Read docs/plan/prompts/S30-inner-pages.md and follow it.`

# S28: Case-study cards

You're showing the three case studies on the home page as large, full-width cards with real screenshots and their drawn diagrams. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and the previous session's file in `.tasks/done/`
- `docs/plan/README.md`: D5 as S24 recorded it, D11, the Milestone 3 and Milestone 4 rules and the Definition of done
- `docs/plan/milestone-4.md`, and `docs/DESIGN_SYSTEM.md` as S25 rewrote it
- `work_index` in `packages/content-schema` and its renderer, `src/diagrams/`, `public/assets/case-studies/`, the CMS media library (`cms/src/lib`)

## 2. Where we are

- The case studies are rows with thumbnails about 200 px wide, dark on dark.
- Screenshots exist for norav.dev and Nova Prism. Proof App has none, only its drawn judging-queue diagram.
- No local setup has a Blob store, so library images are tested with fixtures.
- After S27, the entry has about 780 bytes of gzip left on CI and the stylesheet about 770. `src/content/image-sizes.json` costs about 200 bytes of gzip wherever it is imported, so read it from the cards' lazy chunk, never from the entry. A card whose link may leave the app (a document, another language) goes through `SiteLink` in `src/components/navigation/`.
- S27's `photo` on `hero` is the pattern for a path field: `SITE_PATH` in `packages/content-schema/src/blocks/hero.ts` refuses another origin, including a path with a tab or line break, which a browser drops before it reads the URL.

## 3. Goal and principles

- Each card leads with real work: a screenshot or the diagram, at its real ratio, large enough to read.
- The images come through media fields, so the owner can change them in the CMS.

## 4. Reference

- **ECC and skills:** `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`. Skills: `impeccable`'s `layout.md`, `performance`, `accessibility`.

## 5. Rules

"Session rules", "Milestone 3 rules" and "Milestone 4 rules" in `docs/plan/README.md` apply.

## 6. Tasks in order

1. **A card variant of `work_index`,** an optional setting with a default, tests first.
2. **Media fields** for each card's image, with known dimensions, falling back to today's static paths.
3. **The cards,** in the new system, lazy below the first screen, with no shift when an image arrives.
4. **Check** `motion:check` both ways, and the cards at 320 to 1920 px in both languages. Then the PR, the merge, the migration and the publish.

## 7. At the end

- Move the task file to `.tasks/done/`, with before-and-after numbers. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S29, edit `prompts/S29-numbers-roles-contact.md` in this PR.
- Start S29 as D24 says, with the line `Read docs/plan/prompts/S29-numbers-roles-contact.md and follow it.`

# S21: Covers, one renderer, translations

You're drawing each post's cover from the post itself, drawing every share card with one renderer, and making a release warn when Russian falls behind English. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md` (the share-card and Russian entries in the Tech debt register), `.tasks/RETRO.md`, and `.tasks/done/S20-between-pages.md`
- `docs/plan/README.md`: D12, D13, the Milestone 3 rules and the Definition of done
- `docs/plan/milestone-3.md`: the Writing row and improvements 5 and 8
- `docs/plan/asset-prompts.md`, section 4
- `scripts/share-cards.mjs`, `scripts/generate-share-card.mjs`, `public/og.png`, `src/components/posts/`
- The CMS's `release` script and its logic in `cms/src/lib`

## 2. Where we are

- The one post, `/writing/baked-content`, has no cover. Its share card shows its title.
- `/og.png` is drawn by Chrome in `scripts/generate-share-card.mjs` and committed. Every other card is drawn at build time by satori and resvg in `scripts/share-cards.mjs`. Two renderers draw one look.
- Russian follows English by hand. A change to English copy without its Russian row leaves Russian showing the old line, and nothing says so.

## 3. Goal and principles

- A post's cover is a picture of its structure: one band per section, its length that section's word count, its rhythm seeded by the slug. It is honest because it's computed, and needs no generator.
- One renderer draws every share card, `og.png` included.
- A release that would leave Russian behind says so before it publishes.

## 4. Reference

- **ECC:** `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`, and `ecc:security-reviewer` for the CMS change.
- **Skills:** `emil-design-eng` for the cover's composition, `accessibility` (the cover is decorative), `seo` for the share cards.

## 5. Rules

"Session rules" and "Milestone 3 rules" in `docs/plan/README.md` apply. A CMS script's logic lives in `cms/src/lib` with its test (`CLAUDE.md`). Nothing runs on production: the warning is read-only.

## 6. Tasks in order

1. **Covers**, tests first: a pure function from a post's body and slug to an SVG, the same input always giving the same picture. Built at build time, shown on `/writing` and on the post, `alt=""`. The post's share card uses the same SVG.
2. **One renderer.** Draw `og.png` with satori in `share-cards.mjs`, compare it with the committed one at full size, and remove `generate-share-card.mjs` once they match in layout and type.
3. **The warning.** In `cms/src/lib`, tests first: for each block, whether its English row changed since the last publication while its Russian row didn't. `release` prints the blocks it finds, in its dry run and before it publishes, and goes on. It never blocks a release.
4. **Check.** Every route's share card is drawn, `/` and `/ru/` included. `/writing` and the post at 1440, 375 and 320 px. The CMS tests and build pass.
5. Open the PR and merge it.

## 7. At the end

- Move the task file to `.tasks/done/`. Update `STATE.md`, removing the two-renderer and the Russian-drift entries from the Tech debt register, and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S22, edit `prompts/S22-demo-pages.md` in this PR.
- Start S22 as D24 says, with the line `Read docs/plan/prompts/S22-demo-pages.md and follow it.`

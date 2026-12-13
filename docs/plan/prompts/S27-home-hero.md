# S27: The hero

You're building the home page's first screen as a business card: name, role, the H1, one line, the photo, two buttons and the open-to-work status. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and the previous session's file in `.tasks/done/`
- `docs/plan/README.md`: D5 as S24 recorded it, D11, the Milestone 3 and Milestone 4 rules and the Definition of done
- `docs/plan/milestone-4.md`, and `docs/DESIGN_SYSTEM.md` as S25 rewrote it
- The `hero` block in `packages/content-schema` and its renderer, `public/assets/img/norayr-avetisyan.webp`, `scripts/measure-live.mjs`, `lighthouserc.json`

## 2. Where we are

- The H1 is the LCP of `/` today: 0.98 s live, `/ru/` 1.00 s. D11 needs both under 1.0 s.
- On `/about` the photo is the LCP at 2.85 s locally. Lighthouse counts every request that starts before a picture paints.
- S26 left you the shell ("Page grid" in `docs/DESIGN_SYSTEM.md`). Build the hero on `PageGrid` (`src/components/layout`), comp B's 1440 px page with the gutter inside, so its left edge is the nav's. The nav is fixed over the page, so the photo can run under it, as comp B's does.
- A heading size now carries its own weight: `text-heading-display` alone is 800 and `text-heading-thesis` 600, and a weight class on the element still wins. Comp B's buttons are 700, which no class gives (the lint refuses `font-bold`): give the button text a type role, built in `packages/design-tokens/scripts/build.mjs` like `type-label`, rather than asking for a lint change.
- The Lab is in the footer now (migration 0051), so the home page ends with the contact block. Its old home-page form (the `.lab-*` rules in `src/index.css`, `LabCard`, the WebGL specimen in `src/gl`) still ships, drawn only where a teaser sits outside the footer. Deleting it needs the owner's "yes" (G4), which S26 asked for.
- The page's stylesheet had 237 B of gzip left after S26 (`size:check`). The hero adds CSS, so measure early. If the owner said yes to deleting the Lab's old form, that frees a few hundred bytes.

## 3. Goal and principles

- The hero as S24's comp drew it, in the new system, with the photo.
- `/` and `/ru/` stay under 1.0 s live: the photo is sized, same-origin and never ahead of the H1 on a phone, or the H1 stays the LCP.

## 4. Reference

- **ECC and skills:** `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`. Skills: `core-web-vitals` first, `performance`, `impeccable`'s `craft-floor.md`, `accessibility`.

## 5. Rules

"Session rules", "Milestone 3 rules" and "Milestone 4 rules" in `docs/plan/README.md` apply.

## 6. Tasks in order

1. **Measure first:** Lighthouse, mobile preset, median of 3, on `/` and `/ru/`, on `site-built` and live; name the LCP element.
2. **A `photo` field** on `hero`: optional, a media field with known dimensions, defaulting to the `/about` file.
3. **The hero,** tests first, prerendered in its final state. Nothing above the fold starts at `opacity: 0`.
4. **Prove the LCP** with the photo held back and with the faces held back.
5. **Check** `motion:check` both ways on `/` and `/ru/` at every width. Then the PR, the merge, the migration and the publish.

## 7. At the end

- Move the task file to `.tasks/done/`, with before-and-after numbers. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- After the deploy, run `npm run measure:live`. If `/` or `/ru/` is over 1.0 s, fix it before S28 starts.
- If what you found changes S28, edit `prompts/S28-case-study-cards.md` in this PR.
- Start S28 as D24 says, with the line `Read docs/plan/prompts/S28-case-study-cards.md and follow it.`

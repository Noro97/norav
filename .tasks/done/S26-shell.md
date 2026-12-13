# S26: The shell

**Status:** done, 2026-12-13. PR #202 (the code, merged as 149e0b4), 0051 and version 42 on production, then the snapshot PR from `claude/s26-snapshot`
**Origin:** `docs/plan/prompts/S26-shell.md`, Milestone 4 (`docs/plan/milestone-4.md`), D5 (comp B)
**Branch:** `claude/s26-shell`, from `main` at da92ed6 (#201 merged)

## What's being done

1. **The grid.** Comp B's page (1440 px, gutter inside, so content runs to 1,280 px from 1,600 px up) and a 12-column grid in `packages/design-tokens`, and one layout primitive, `PageGrid`, that every left edge can share. Tests first.
2. **700.** A heading size carries its own weight (`--text-heading-*--font-weight`), so comp B's 700 headings need no class and the lint stays as it is.
3. **The nav and the footer** in comp B's system, on `PageGrid`. The footer is the page's one `contentinfo` landmark, on the 12 columns, in comp B's order: who and how, Pages, Reach me, the Lab card, then the terminal's button and the terminal. Keyboard and screen-reader use as today.
4. **The terminal** restyled to comp B's raised panel; its power-on and `pipeline` unchanged.
5. **The Lab teaser** draws a small card with the static poster when it sits on `site`; migration 0051 moves its row from `home` to `site`, between the footer block and the terminal. The page form stays, drawn wherever a teaser sits outside the footer; deleting it, with `LabCard`, the WebGL specimen and the `.lab-*` CSS, is outside this diff and waits on the owner (G4).
6. **`/site`** is never a page: the router draws NotFound for it in every language and in preview, the prerender skips it, and the CMS preview of `site` opens the home page.

## How it's verified

- Tests first: the tokens test, `PageGrid`, `resolveSlug`/`rendersHere` for `site`, the App drawing NotFound at `/site` and `/ru/site`, `routes()` without `site`, the CMS preview path, the footer's Lab card, 0051's block in `db/tests/schema.test.mjs`.
- `tsc`, lint, the site's, CMS's and schema tests, the build, `size:check`, `chunks:check`, `prerender:check`.
- Screenshots and measurements on `site-built` (a copy on port 4181) before and after at 1920, 1440, 1024, 375 and 320 px in both languages: no sideways scroll, the nav's left edge on the sections' edge, an empty console.
- `motion:check` plain and with `--hold-ms 3000` on every route, both languages.
- Production through the runbook: backup, rehearsal, 0051, the dry run, release, the snapshot PR.

## Log

- **Before.** `main` at da92ed6, built with version 41: entry JS 103.2 KB gzip (1,412 B left), CSS 16.3 KB gzip (704 B left), 57 lazy chunks. At 1440 px the nav's logo starts at x = 152 and every section at x = 80; at 1920 px, 400 and 320: the header put the gutter inside the 1280 px box and the sections outside it. The home page's Lab section is 1,035 px tall at 1440 px.
- **The page's width.** The prompt and `DESIGN_SYSTEM.md` said comp B's content runs to 1440 px. Comp B's CSS says the page does: `.wrap` is `max-width: 1440px` on a border-box with the gutter as padding, so its content is 1,296 px at 1440 and 1,280 px from 1,600 px up. The tokens follow the CSS: `layout.page` is 1440 px (`--container-page`), `--container-content` is the page less two gutters. A 1440 px content box would have widened every unrebuilt section at 1920 px, which comp B doesn't do. Recorded in "Page grid" in `DESIGN_SYSTEM.md`.
- **The footer's order.** The first cut kept the terminal button in `site_footer` and put the Lab card between it and the terminal; at 1280 px the card sits top right, so Tab went button, Lab, terminal against the eye, and on a phone the terminal opened under the Lab card, away from its button. The button moved to `TerminalSlot`, above the terminal, so the order is comp B's at every width: links, Lab, button, terminal. Its words stay in `site_footer` (`terminalOpenLabel`); moving them to `terminal_footer` would need a content migration, left as a follow-up.
- **The footer element stays mounted.** Mounting `<footer>` only on real pages left `useRouterLinks` unattached after a client-side 404 (its effect reads the ref once). It's always in the document now, `hidden` and empty under a 404.
- **0051's guard.** The security review found that a block on `site` holding the teaser's anchor would hit the unique `(page_id, anchor_id)` index and fail the run; the migration leaves such a database as it was, with a test.
- **The active nav item** stays coral, as the colour table says; only its text and the links around it changed.
- **Checked locally with the Lab in the footer.** A copy of the v41 snapshot with the teaser moved, as 0051 will move it, built and photographed at 1920 to 320 px in both languages: no sideways scroll, no console errors, the card beside the links from 1280 px and under them below; the terminal opens under its button. Focus runs logo, Pages, Reach me, "Open the Lab", the terminal's button at 1440 and at 375 px, top to bottom as drawn. With the card the footer is 463 px tall at 1440 (509 in Russian) and 1,176 at 375, and the home page loses its 1,035 px Lab section.
- **After (code, before the release).** Entry JS 103.5 KB gzip (1,121 B left), CSS 16.8 KB gzip (237 B left), 57 lazy chunks. The nav's logo and every section start at the same x at every width: 320, 72, 51, 20, 20 at 1920, 1440, 1024, 375, 320. The footer is 422 px tall at 1024 px and up (412 before) and 843 at 375 (842).
- **Reviews.** Code review, React review and the security reviewer on 0051 and the preview route: no critical or high findings. Acted on: the footer's order, the mounted footer, the anchor guard, stale comments, a duplicate guard in `BlockRenderer`. Left: the Lab link's name is "Open the Lab" without the card's title (clear on its own); the chrome form of `LabTeaser` still calls `useCollection` and `useReveal` for the page form's sake (rules of hooks); deleting the page form would end that.
- **`motion:check`** on the final build (`site-built` copy on port 4181), every route in both languages at 320, 375, 412 and 1024 px, plain and reduced: plain 208 rows, `--hold-ms 3000` 208, `--hold sofia --hold-ms 3000` 208. No failure in 624. The prompt also asked for the faces at 412 px, which the default widths miss: `--widths 412 --hold sofia --hold-ms 3000` on version 42's build read 52 views, no failure. When the faces land, 50 move by at most 0.0007, and `/ru/demos/filtergraph/` moves 0.0189 where its demo frame wraps at another word, a route S25 recorded.
- **Merged.** PR #202's checks all passed; it was opened without the label so `motion:check` could finish, and its merge job, already done, merged nothing after the label went on until it was rerun (RETRO; now a rule in "Merging (D20)"). Merged as 149e0b4 at 14:56 UTC.
- **Production, through the runbook.** Version 41 and 50 migrations noted, content backup `norav-content-2026-12-13.dump` (888 KB) taken, restored into a private Postgres. There 0051 moved the teaser from `home` (5500) to `site` (1500, between `site_footer` at 1000 and `terminal_footer` at 2000) at version 2, and the release dry run read 82 changes against version 41: in each language the home page loses the Lab block, so the contact block takes its index, and on `site` the teaser takes index 1 ahead of the terminal. No new copy. On production 0051 applied (51 migrations), the dry run matched the rehearsal line for line with the same checksum, and `release:production --expect 7393e19bee85…` published version 42 at 14:57 UTC, `rebuild: not_configured`. Health and the uncached manifest both read 42.
- **The snapshot PR** bakes version 42 (36 lines a language: the teaser's move) and makes the prerender test strict: the footer of `/work` holds the links, then "Open the Lab", then the terminal's button, and the home page's `main` has no Lab link. Both tests failed on version 41 and pass on 42. `tsc`, lint, 1,102 tests, the build, `size:check` (JS 1,122 B left, CSS 237 B, content 6,082 B), `chunks:check` (57) and `prerender:check` (26 routes) pass. On its build at 1440 px the card sits in columns 9 to 12 (x 948, 414 px wide), the footer is 464 px tall, the console is empty; at 375 px in Russian `main` has no Lab and the footer 1,197 px tall holds it; no sideways scroll.

- **Live, after #202's deploy,** `measure:live` (median of 5): `/` 1.00 s and `/ru/` 0.99 s, first byte 93 and 90 ms, the same as after S25's deploy. The script flags `/` as past 1.00 s by less than the rounding: the nav moved to the grid without moving the first paint.

## Left for later

- **The Lab's page form** (`LabTeaser`'s section, `LabCard`, `LabSpecimen` and `Enhance`'s WebGL piece in `src/gl`, the `.lab-*` rules in `src/index.css`, their chunk budgets and class-source entries) still ships. Nothing published since version 42 draws it. Deleting it is outside S26's diff, so it waits on the owner's yes (G4); it would free a few hundred bytes of the stylesheet's 237.
- **The terminal button's words** live in `site_footer` (`terminalOpenLabel`, `terminalCloseLabel`) while `TerminalSlot` draws the button. Moving them to `terminal_footer` needs a content migration and a release.


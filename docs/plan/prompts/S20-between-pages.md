# S20: Between pages

You're making the moves between pages feel like one site: real transitions, a 404 that shows the way, and a contact block that tells the reader the time where the owner is. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and `.tasks/done/S19-evidence-and-time.md`
- `docs/plan/README.md`: D15, D23, the Milestone 3 rules and the Definition of done
- `docs/plan/milestone-3.md`: the Navigation, 404 and Contact rows
- `docs/plan/facts.md`, line "Yerevan, Armenia (UTC+4). Remote, EU/US overlap"
- `src/App.tsx`, `src/hooks/useRouterLinks.ts`, `src/content/address.ts`, `src/components/NotFound.tsx`, `src/components/sections/ContactCTA.tsx`, `scripts/prerender.mjs`, the `@view-transition` rule in `src/index.css`
- `docs/plan/runbook-publish.md`

## 2. Where we are

- `@view-transition { navigation: auto }` covers only full page loads. SPA navigation through react-router changes the page with no transition.
- `useRouterLinks` takes a click only when `rendersHere` says the app can draw the address.
- The 404 page is `NotFound`, prerendered as `404.html`, with no map of the site.
- The contact block's published copy says the owner works from Yerevan (UTC+4), remotely, with EU and US hours overlapping. Armenia has no daylight saving time.
- `useScrollToTopOnNavigate` runs on every navigation (`location.key`) and skips only a change of the query alone, which is how a tool is chosen on `/about` (S19, `useChosenTool`: a `replace` with `preventScrollReset`). Choosing a tool isn't a move between pages, so it gets no page transition either.
- `useChosenTool` keeps the hash when it writes `?tool=`, because the preview token rides there. `useRouterLinks` still navigates to `pathname + search` and drops it, so a reload after an in-app click in preview shows published content. Decide that while the navigation is open anyway.

## 3. Goal and principles

- A click from a list to a page feels like one motion: the row's title becomes the page's H1.
- A wrong address shows where the reader is and every way out.
- The reader sees, without arithmetic, whether the owner's working day overlaps theirs.
- All three are progressive: without the browser feature or JavaScript, the site behaves as it does today.

## 4. Reference

- **ECC:** `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`, and `ecc:security-reviewer` for the migration.
- **Skills:** `emil-design-eng` and `animation-performance` for the transitions, `accessibility` (focus after navigation, the 404 map as links), `core-web-vitals` (no LCP or INP cost), `break-ui`, `review-animations`, and the `motion-check` procedure.

## 5. Rules

"Session rules" and "Milestone 3 rules" in `docs/plan/README.md` apply. Publishing is gates G2 and G3. The time line's words are new copy, so they get one review.

## 6. Tasks in order

1. **Transitions**, tests first. Wrap the router's navigation in `document.startViewTransition` where it exists; react-router 7 may already offer this through its `viewTransition` option, so read its docs before writing your own. A case-study or demo row's title and the page's H1 share a `view-transition-name`. Prefetch the next page's chunk on hover, focus or touch. Gentle: a 150 ms crossfade. Focus lands where it does today, and scroll position behaves as `useScrollToTopOnNavigate` says.
2. **404 map.** Drawn at build time from the snapshot's published pages, as links, in `404.html`. After hydration, the requested path is drawn as a dead end beside the nearest real page. Below 768 px it's a list.
3. **Your time and mine.** In the contact block, a line with the time in Yerevan, how far ahead of or behind the reader it is, and the minute in rust. The prerendered HTML holds a box of the final size with the static line from the copy; the client fills in the time after mount, so hydration matches. `Intl` only, no clock library.
4. **Check** with the `motion-check` procedure, reduced motion on and off, English and Russian, including `/ru/` to `/ru/work/norav`. A navigation adds no layout shift and keeps INP within the baseline. Firefox and Safari without view transitions behave as today.
5. **Open the code PR** and merge it. It renders correctly with the content published now.
6. **Migration 0048** adds the time line's label in `en` and `ru`, with its test block. **Report to me and wait** for the copy review, on the finished page in both languages (G3).
7. **Publish** through the runbook, then the snapshot PR.

## 7. At the end

- Move the task file to `.tasks/done/`, with the approved copy. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S21, edit `prompts/S21-covers-and-translations.md` in the code PR.
- After the snapshot PR merges, run `npm run measure:live` and record it.
- Start S21 as D24 says, with the line `Read docs/plan/prompts/S21-covers-and-translations.md and follow it.`

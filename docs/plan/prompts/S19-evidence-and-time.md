# S19: Evidence and time

You're tying the home page's numbers to their proof, putting the career on one time axis, and letting the stack point at the roles that used it. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and `.tasks/done/S18-home-index.md`
- `docs/plan/README.md`: D3, D15, the Milestone 3 rules and the Definition of done
- `docs/plan/milestone-3.md`: the Impact strip, Experience and About stack rows
- `docs/plan/facts.md`, especially Experience and Approved numbers
- `src/components/sections/ImpactStrip.tsx`, `ExperienceTimeline.tsx`, `Stack.tsx`, and the `experience` collection in both snapshots
- `docs/plan/runbook-publish.md`

## 2. Where we are

- The impact strip shows numbers, each with a `source` line ("Since August 2018", "MTS Web Services" and so on), and no link to the page that proves it.
- Each experience entry has a `stack` list and a `period`. Since version 34 the period is translatable copy ("Sep 2026 — Present"), so no machine-readable date exists.
- The first role in `facts.md` starts in Aug 2018. Some roles overlap: Proof App (Nov 2025 – Jun 2026) with Vizogen (Sep 2025 – Feb 2026).
- The About stack lists tools, unconnected to the roles.

## 3. Goal and principles

- Every number leads to its evidence. A reader can check any claim in one click.
- The time axis shows the career's shape at a glance: length, overlaps, what's current.
- The stack becomes evidence: choosing a tool shows where it was used, from data the site already publishes.
- No new claims. Links point at pages that already say the thing; dates and tools come from `facts.md` and the published entries.

## 4. Reference

- **ECC:** `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`, and `ecc:security-reviewer` for the migration.
- **Skills:** `accessibility` (a link per number, the axis as a list to a screen reader), `break-ui` (long company names, Russian at 320 px), `emil-design-eng`, and the `motion-check` procedure.

## 5. Rules

"Session rules" and "Milestone 3 rules" in `docs/plan/README.md` apply. Publishing is gate G2. Migration 0047 changes data only, not copy, so it needs no review. If you find you need new words, stop and ask for one review (G3).

## 6. Tasks in order

1. **Schema**, tests first: each impact stat gains an optional `href`; each experience entry gains optional `start` and `end` as `YYYY-MM`, with `end` absent for the current role. No defaults, so the published version's rows still parse (38 at S18's end; read it from `api/health`).
2. **Impact strip.** A number with an `href` is a link to its proof. On hover or focus a line draws from the number toward its source; gentle: the line appears without drawing. S18's `mayMoveOnHover` (`src/motion/hoverMotion.ts`) gates motion that answers a pointer, and `useHoverClip` shows how to ignore the focus a click or tap gives a link. Root-relative links stay in the app, as `rendersHere` decides.
3. **Time axis.** The timeline draws the roles on one axis from the first role's start to "Present", widths computed at build time and in the prerendered HTML. "Present" is the snapshot's `publishedAt`, never the clock at render time, so hydration matches. Overlapping roles take their own lane. The current role ends in a rust live mark. Below 768 px it's vertical. A screen reader gets the roles as a list with their periods.
4. **Stack to roles.** Choosing a tool on `/about` highlights the roles whose `stack` names it, and writes `?tool=` to the address so the view can be shared. The page loads with `?tool=` applied. Gentle: the highlight changes with no transition.
5. **Migration 0047**, data only: each stat's `href` to the page that proves it, and each role's `start` and `end` from `facts.md`, in `en` and `ru`. Its test block, and the mapping recorded in the PR.
6. **Check** with the `motion-check` procedure at 1440, 768, 375 and 320 px, reduced motion on and off, English and Russian. The code PR renders correctly with the published version, which has none of the new fields. Open it and merge it.
7. **Publish** through the runbook, then the snapshot PR.

## 7. At the end

- Move the task file to `.tasks/done/`. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S20, edit `prompts/S20-between-pages.md` in the code PR.
- After the snapshot PR merges, run `npm run measure:live` and record it.
- Start S20 as D24 says, with the line `Read docs/plan/prompts/S20-between-pages.md and follow it.`

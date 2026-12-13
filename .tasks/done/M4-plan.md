# Milestone 4 plan

**Date:** 2026-12-13. **Branch:** `claude/milestone-4-plan`. Asked by the owner in the S23 follow-ups session, after Milestone 3 closed.

## What the owner asked

A skill-finding pass, an answer to why the design looks poor, pages that don't open and CMS components the site doesn't use, and a plan, through grilling, to turn the site into a "super business card".

## What was found

- **Skills:** `npx skills find` over six queries. `impeccable` (`pbakaus/impeccable`, 126K stars, Apache-2.0) fits best: critique, typeset, layout, bolder and a portfolio mode. Installed at `6a5c946` into the main checkout's `.claude/skills/` from a scratch clone, since `npx skills add` writes `skills-lock.json` into the project. Its launcher downloads a platform binary from the project's releases, so it isn't run.
- **Pages:** all 34 internal links on nine pages, English and Russian, open when clicked inside the app in Chrome. `/cv` opens the PDF. A direct load of `/site` redirects home; the router still resolves `site`.
- **CMS:** of the 23 block types only `testimonials` sits on no page (D19). The site uses none of the media library: every image is a static `/assets` path. The collections, theme and profile are all read.
- **Design:** one template on every section, thumbnails about 200 px wide dark on dark, half the width used at 1440 px, one accent, the photo only on `/about`, about 600 px of empty space under the Lab teaser on the desktop home page.

## Decided

Two grilling rounds, "yes" to every recommendation: see "Decided 2026-12-13: Milestone 4" in `STATE.md`.

## Delivered

`docs/plan/milestone-4.md`, the Milestone 4 table and rules in `docs/plan/README.md` with D4, D5, D14 and D24 changed and "a light theme" out of the non-goals, prompts S24 to S32, and `STATE.md`. The session table was drafted by `ecc:planner` and its paths and numbers checked against the files.

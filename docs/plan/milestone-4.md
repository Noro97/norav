# Milestone 4: a business card

**Planned:** 2026-12-13, right after Milestone 3 closed.
**Sessions:** S24 to S32, one at a time, each starting the next (D24). The table and the rules are in "Sessions" in `README.md`, and each session has its prompt in `prompts/`.
**Decisions it rests on:** D4, D5 and D14 in `README.md`, changed by the owner on 2026-12-13 under G7, and the non-goal "a light theme", lifted the same day.

The owner said the design looks poor and asked for the site to become a "super business card". Two grilling rounds on 2026-12-13 settled what that means. The Goal in `README.md` doesn't change: a hiring manager in 2–3 minutes sees a senior fullstack engineer worth talking to, and a recruiter in 30 seconds gets the role, the level and the contact. What changes is the presentation: a new visual direction, and a home page that says who, what and how to reach in one pass.

## Where the project stands

The record is `.tasks/STATE.md` and `.tasks/done/`. In short, on 2026-12-13:

- **Shipped.** Milestones 1 to 3, the last closed by S23, then three follow-ups: a fallback face for Inter, a picture of NexusRoute's map in its blueprint, and a message when a demo fails to load.
- **Production.** Content version 40, 49 migrations, English and Russian.
- **Speed.** Live median LCP of `/` 0.98 s and `/ru/` 1.00 s; `/demos/nexusroute` performance 100 with LCP 1.54 s.
- **Room.** Entry JS 103.1 KB gzip with 1,456 bytes left, CSS 16.5 KB gzip with 538 bytes left (after the Inter fallback).

**The audit behind this plan** (2026-12-13, in Chrome on norav.dev at 1440 and 390 px):

- Every section uses one template: a mono label, a huge black heading, rows split by hairlines. The case studies, the demos and the roles look alike.
- The work is shown as thumbnails about 200 px wide, dark on dark. At 1440 px the content uses about half the width. There's one accent colour, and the photo is only on `/about`.
- The Lab teaser leaves about 600 px of empty space on the desktop home page.
- All 34 internal links on nine pages open. `/cv` opens the PDF. A direct load of `/site` already redirects home (`vercel.json`), but the router still resolves `site`, the footer's content, as a page.
- Of the 23 block types, only `testimonials` sits on no page (D19). The site uses none of the CMS media library: every image is a static `/assets` path.

## Principles

### Look open, facts fixed

The owner picked comp B, "Night portrait", in S24: D5 holds its palette, faces and layout. Today's look is the anti-reference: no section repeats "mono label, huge black heading, hairline rows". The content stays: the facts come from `facts.md`, the voice is plain first person (D15), the H1 thesis stays (D2), and new words are short, in English and Russian, with one review per session before they publish (D23).

### Foundations first

Tokens, then the shell, then the sections. No section hardcodes a colour. Before a palette goes live, every existing section is checked under it locally, because the theme lives in content (migration 0038) and a light palette breaks anything that assumes dark.

### Speed is a rule, not a goal

D11 holds through every session: the live median LCP of `/` under 1.0 s, Lighthouse 95+, the entry and lazy-chunk budgets, `motion:check`, `chunks:check` and `size:check`. A photo in the hero is the main risk to it (see Risks).

### Editable, not hardcoded

Everything new is a CMS block or a field on one, and images go through the media library with known dimensions. A new field is optional with a default, because publish validates every published row against the registry. A block that has to go follows the two-step rule.

### Motion stays purposeful

D5's motion rule stays: one purposeful animated or interactive idea per section, nothing else moves, and reduced motion means fewer and gentler changes, not none.

## The home page as a business card

In order:

1. **Hero.** Name, role, the H1, one line, the photo (the file `/about` uses), two buttons and the open-to-work status.
2. **Three case studies** as large, full-width cards with real screenshots and the code-drawn diagrams.
3. **The four numbers**, final from the first frame.
4. **The three latest roles**, with a link to the full experience on `/about`.
5. **Contact.**

The four live demos move to `/work`, which already lists them, and the home page keeps one line that links there (D4). The Lab teaser moves to the footer. The terminal footer stays on every page, restyled.

## Why this order

- **S24 first,** because every later session depends on the direction, and three rendered comps are cheaper to judge than a description. Comps are throwaway: only decisions and token values cross over.
- **S25 tokens and type** before any section, so sections are rebuilt once. Deleting the dead kit CSS first gives the budget room the new type needs.
- **S26 the shell** (grid, nav, footer, terminal) before the sections, since every page shares it.
- **S27 to S29 the home page,** top to bottom, so each merge leaves a coherent page: the hero, then the case-study cards, then the numbers, roles and contact with the demos moving to `/work`.
- **S30 and S31 the inner pages,** after the home page proves the system.
- **S32 the sweep and the close,** including step two of any block removal.

## Risks

- **The photo and the LCP.** On `/about`, where the photo is the LCP, the local LCP is 2.85 s. Lighthouse counts every request that starts before a picture paints. On a phone the photo must stay smaller than the H1's box or below the first screen, or come as a sized, same-origin variant with `fetchpriority` and nothing requested ahead of it. S27 measures before it designs.
- **CMS media through Blob.** No local setup has a Blob store, so library images are tested with fixtures, and the first real upload happens on production. A first-screen image never comes from the Blob origin.
- **Russian.** Cyrillic wraps longer, new faces need new fallback faces (the `Inter Fallback` method in `docs/DESIGN_SYSTEM.md`), and every session checks 320 and 375 px in both languages.
- **The palette goes live through content.** A palette change needs a migration, a publish and a snapshot PR, since `release` still reports `rebuild: not_configured`.
- **Block removal.** `lab_teaser` leaving the home page, and any replaced block, follow the two-step rule: a migration and a publish first, the code in S32. Extending a block is preferred, so step two is rarely needed.
- **Budgets.** 538 bytes of CSS gzip is little room for a new type system. S25 frees room by deleting the kit rules, and any raised limit is recorded with its reason.

## The owner's track

- **S24:** pick a comp, say what to borrow from the others, and confirm the faces.
- **S28, optionally:** Proof App screenshots. Without them its card uses the drawn judging-queue diagram.
- **S29 and S30:** one copy review each, on the finished pages.
- Unchanged from Milestone 3, blocking nothing: two real testimonials (D19), the deploy hook `release` reads (G2), the Desktop backups.

## How the milestone is checked

- The three directions in S24 differ in layout, not only in colour, and the owner's pick is recorded in D5.
- No page uses the old template, and `impeccable`'s critique playbook, read as text, finds no section that repeats it.
- The home page shows the hero with the photo, the three case-study cards, the numbers, three roles and contact, in both languages, at 320 to 1920 px.
- D11 holds: `measure:live` reads `/` and `/ru/` at or under 1.0 s after each session that can move them, Lighthouse stays 95+, and the budgets pass.
- S32's baseline table sits beside S23's in `STATE.md`.

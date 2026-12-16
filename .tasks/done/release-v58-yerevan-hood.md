# Version 58: Yerevan Hood, and /work shows every project (2026-12-16)

**What changed.**
- norav#261 (82da85d) brought migration 0072. `/work/yerevan-hood` is the fifth case study, in English and Russian, with five desktop shots (`public/assets/case-studies/yerevan-hood/*-desktop-v1.webp`), links to the live game and its public repo, and an empty retro. Both case lists end with it, and Nova Prism's card has its trading screen.
- `/work`'s intro is "Five projects, four demos.", its gallery shows one screen per project with the newer files, its numbers show Yerkir's 600+ backend tests in place of Socket.IO events, and its tools show PixiJS and Django in place of Socket.IO and Drizzle. Yerkir's outcome no longer says where the CRM is served from.
- `facts.md` has a Yerevan Hood row. The art is "AI-generated art (Google's image model)", never hand-painted, and the phone pads aren't mentioned. D3 allows five cases (G7).
- Below 768 px a case card's panel sits under its picture, and Proof's card draws the narrow, labelled judging-queue diagram.
- The game's README no longer says hand-painted (Noro97/yerevan-hood#9).

**Checked.**
- tsc, lint, the site's tests (1671), build, `size:check` (CSS 209 bytes of gzip left; Russian's largest page 11.4 of 20 KB), `chunks:check`, the schema tests (511).
- The rehearsal on a copy of production refused the first draft: three metric labels were over the case study's 40 characters. They were shortened in 0072 before merge. The security review's two low findings were fixed too: 0072 skips a trashed page and edits Yerkir's outcome only where the exact sentence is there.
- Production: backup at version 57, 0072 applied (72 migrations), and the dry run's 74 changes equal to the rehearsal's with UUIDs masked. Version 58 (92176d62…) went out at 13:18:44 UTC.

**Left.**
- Case share cards from their lead screenshots (item 15): a page gets a cropped card when its `seo` names `ogImage`, optionally with `ogImageFocus`. None of the five does, so each still gets the drawn text card. That needs a migration and version 59.
- Yerkir's redesign and CRM shots wait for the owner's `make db-pull` and a local stack. The redesign's caption is "redesign in progress, run locally on anonymised data".
- Proof's screenshots wait for the owner's recording.

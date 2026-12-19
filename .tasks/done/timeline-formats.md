# Every job says its format, and no title says Senior (2026-12-19)

The owner asked for a site a recruiter reads in 30 seconds: the role, how each job is arranged, and that the overlaps are honest. The owner said yes to the texts and the CV before anything deployed.

**What changed.**
- **Headline.** "Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows" on the site, in the metadata, the share cards, the terminal and the CV. "Senior" is gone everywhere, the Appfox title included. No React Native: no project in `facts.md` shows it.
- **Timeline.** A line for the format and load under each role's period, on the home page and About. Yerkir leads as the main job, then Fendr and Nova Prism, which is new there. Proof App is one line.
- **Corrections from the owner.** Yerkir began in December 2025, not 2024, so it no longer overlaps MTS. MTS was full-time and Vizogen part-time. The hero, "What I do" and About's tile cite Yerkir, Vizogen and Nova Prism in place of Proof App.
- **Projects.** `case_study` has a `format` field, shown on the cards and over the summary: Yerkir and Nova Prism as client work, norav.dev as a personal project, Yerevan Hood as a mini-startup with friends. `/work` counts four projects, and its numbers and tools no longer come from Proof App.
- **Cards on short phones.** The new line took the room that kept the strips of the covered cards in view, so under 768 px of height a card leaves out its line of tools, which was cut off there anyway.
- **CV.** The same order, formats and words, on one page.
- **Content** is in migration 0080, in English and Russian. Until its release the site shows version 67, where the only difference is that a role's format gets its own line.

**Checked.**
- 0080 on an in-memory copy of version 67: both languages change alike, no "senior" is left, and a second run changes nothing.
- tsc, lint, site, CMS and schema tests, both builds, `size:check`, `chunks:check`.
- The pages at 1440 and 375 px in English and Russian, with version 67 and with the migrated content: empty console, no sideways scroll.

**Left.**
- 0080 through `docs/plan/runbook-publish.md`, once this has merged and deployed: the content names pictures that ship with it.
- PR 296 asks for Fendr without TIRSoft and for Yerevan Hood as the third role. This request came later and names both, so 296 needs the owner's word, and a new migration number.
- The snapshot PR after the release changes the words three tests pin to the published profile: `shell-metadata`, `portfolio-context` and `terminal-commands`.
- The TODO list in `docs/plan/facts.md`.
- Not checked: Safari, Firefox and a real phone.

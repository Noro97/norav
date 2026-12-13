# S33: the CMS blocks come back, rebuilt in comp B

**Status:** stage 1 of 2 (the blocks), 2026-12-14.

**Changed.** Ten block types are registered again in `packages/content-schema` and drawn by `src/components/sections/s33/`: `cta_banner`, `metrics`, `tech_marquee`, `capabilities`, `process`, `compare_table`, `tool_stack`, `gallery`, `bento_grid`, `projects_intro`. All are tier 1 and repeatable, built from the admin's existing controls (no new field types), with links and pictures shared by both languages. They are bolder than the old kit: display-face numbers and ribbons, raised panels on a long shadow, a tilted screenshot, a coral ask with a huge word behind it. `portfolio_section`, the old tier-2 placer of 53 kit pieces, isn't rebuilt: these blocks cover what it was used for. The CSS budget went from 17.0 to 17.5 KB gzip for their rules.

**Checked.** tsc, lint, 1319 site tests (24 new), 241 schema tests, build, size and chunks; every page at 1440 and 375 px in English and Russian with the planned content baked in locally, no overflow, and nothing in the console but the dev server's note that no local CMS runs. Fixed on the way: the gallery strip's first picture sat on the screen edge, bento tiles kept an empty 13rem on a phone, the comparison table scrolled inside its panel on a phone.

**Left.** Stage 2 places them: migration 0055 (17 sections across home, `/work`, the three case studies, `/about`, `/contact`) with its test, after the owner's copy review, then the publish by the runbook. The Russian snapshot grows to about 27 KB gzip, past the 25 KB content budget, so the snapshot refresh raises it. Two CMS tests use `tech_marquee` and `bento_grid` as examples of removed types; the CMS session owns `cms/` and was asked to swap them.

# S12 follow-ups: the terminal, MerchForge, `/work/norav`'s LCP

**Status:** done, 2026-11-29.

- #157: the terminal's strings and MerchForge (`4c1dfb3`).
- #158: 0043 (`5eb8c1a`). Version 35, published 16:05 UTC, has the new LCP line.
- This PR bakes version 35.

**Origin:** three items from "Left for later" in `.tasks/done/S12-extras.md` and the tech-debt register, handed over by the S12 status session.

## What the prompt assumed, checked

- Production, 2026-11-28: 42 migrations of 42, `publishedVersion` 34. Matches `STATE.md` and the committed snapshot.
- The terminal named GSAP twice and counted "216 (npm)" packages, in both languages. `package.json` declares 20 dependencies. The 216 dates from the commit that added i18n.
- MerchForge at 320 px was worse than recorded. Measured against the left column's content box, the quantity, Premium and total row ran 87 px over, and the size row 48 px. The card's `overflow-hidden` clipped both, so the total read "$2" and XXL was cut off, and nothing scrolled sideways. At 375 px the total row ran over too.
- `/work/norav` says 1.3 s twice, in English and Russian: the fourth metric's value, and a sentence in `outcome`. 1.3 s was S5's measurement, on version 28.

## 1. The terminal's strings

Every line was read against the code. Changed, in both languages:

| Line | Was | Now | Source |
| --- | --- | --- | --- |
| `ls` merchforge | `[React, GSAP, JSON Sync]` | `[React, JSON Sync, Derived Data]` | The widget, and its published tags |
| `neofetch` WM | `GSAP ScrollTrigger` | `framer-motion (modals)` / `(модальные окна)` | `ModalShell` opens every modal with a framer-motion spring |
| `neofetch` GPU | `CSS + SVG` | `CSS + SVG + canvas` | canvas-confetti draws on a canvas in FilterGraph's modal |
| `neofetch` Packages | `216 (npm)` | `20 (npm)` | `package.json`'s `dependencies` |

Kept, because they're true: React 19 and Vite 6, TypeScript 5.9 strict, Tailwind CSS 4.1, Zustand, "since 2018" (`facts.md`: since August 2018), and every other `ls` line (100 rows, simulated data, URL state, TON wallet connection and Gemini 2.5 Flash are all in `facts.md` or the code).

Kept on purpose: "Shell: zsh 5.9". No zsh runs here, but the terminal's published title bar reads "visitor@norav.dev ~ zsh" and its status line "zsh". The terminal plays a zsh session, and a truer line would contradict owner-reviewed copy. "OS: Portfolio OS 2.0" is a name in the same game.

The Russian `ls` descriptions now share one column, as the English ones do. Both wrap at 1440 px, as they did before: the terminal is `max-w-3xl`, about 85 characters a line.

`src/i18n/__tests__/terminal-strings.test.ts` checks, in both languages, the package count against `package.json`, the versions named against their ranges, that framer-motion and Zustand are dependencies, and that nothing says GSAP. With the old strings it fails three ways.

## 2. MerchForge at 320 and 375 px

- The quantity, Premium and total row wraps. Below 640 px the total always takes its own line, right-aligned, so pressing + never moves it between lines. From 640 px nothing changes: the row fits on one line at every width from there.
- The size buttons wrap, as the product types already did. At 320 px XL and XXL take a second line; at 375 px all six fit on one.

## 3. `/work/norav`'s LCP (live, version 35)

Measured on the live site, version 34, Lighthouse 13.6.0, mobile preset, 2026-11-28 19:45 UTC: LCP 932, 937 and 958 ms, median 0.94 s, and 100 in performance, accessibility, best practices and SEO. Earlier live medians on `/`: 0.92 s (S8), 0.95 s (S11).

**A, recommended and chosen: a bound, like the page's other figures (35+, 30+, 590+).**

| Where | Language | Now | Draft |
| --- | --- | --- | --- |
| Metric value | en | 1.3s | <1s |
| Metric value | ru | 1,3 с | <1 с |
| `outcome` | en | …with LCP at 1.3 seconds. | …with LCP under a second. |
| `outcome` | ru | …LCP — 1,3 секунды. | …LCP — меньше секунды. |

The labels stay: "LCP on mobile, home page", «LCP на мобильном, главная».

**B: the measured number.** "0.94s" and "0,94 с"; "…with LCP at 0.94 seconds." and «…LCP — 0,94 секунды.» Exact today, and stale after the next measurement, the way 1.3 went.

Why A: it stays true while the medians sit where they have since S4. The risk is that CI fails only above 1.5 s, so a change between 1.0 and 1.5 s would leave the line false without anything turning red. Measuring `/` live after any change that could move it catches that.

Asked with the `grilling` skill on 2026-11-28. The owner answered `Yes, "<1s"` on 2026-11-29.

- **0043** rewrites the metric's value and that one sentence of `outcome` in the `work/norav` `case_study` block, in the English and Russian rows, and nothing where the old wording is gone. `db`: 240 checks, 7 for 0043.
- **#158** merged at `5eb8c1a`, every check green on `33bec2a`. Merging changed nothing live: no deploy runs migrations.
- **Release**, through `docs/plan/runbook-publish.md`:
  - a backup at 16:03 UTC, version 34 and 42 migrations;
  - rehearsed on a restored copy: 0043 applies, and the dry run shows 4 changes, the metric and the sentence in each language, checksum `a5b495a888d7`;
  - 0043 on production, 43 of 43;
  - production's dry run identical to the rehearsal's, line for line and checksum;
  - version 35 released at 16:05:16 UTC, `rebuild: not_configured`;
  - the backup deleted once the manifest read version 35 and the built pages showed the new line.
- **Bake:** this PR commits version 35's snapshots and the sitemap's `lastmod`.

## Verification

- Version 35 built on Node 20: `tsc`, `lint`, 450 tests, `build` (26 routes), `prerender:check` (0 problems), `size:check` (JS 322.0 and 105.0 KB gzip, content 54.8 and 18.7 KB in English, 70.2 and 22.8 KB in Russian).
- `/work/norav` and `/ru/work/norav` on the built site, headless Chrome at 320, 375 and 1440 px: the prerendered HTML and the hydrated page both say "<1s" or «<1 с» and "under a second" or «меньше секунды», no 1.3 s is left on the page (Vizogen's "4.1s to 1.3s" is another fact), no sideways scroll, and an empty console. «<1 с» sits in its card at 375 px in the browser pane.

For #157:


- Site on Node 20: `tsc`, `lint`, 450 tests, `build` (26 routes, 25 share cards), `prerender:check` (26 routes, 0 problems), `size:check`: JS 322.0 KB raw and 105.1 KB gzip of 323 and 106, CSS 100.3 and 15.0 KB, content 54.8 and 18.7 KB in English, 70.2 and 22.7 KB in Russian.
- Built site (`vite preview`) in headless Chrome, `/demos/merchforge` and `/ru/demos/merchforge` at 320, 375 and 1440 px, as loaded and with the dearest case (Hoodie, Premium, 99, $8315.01):
  - every row of the left column ends inside its content box;
  - no sideways scroll;
  - at 1440 px the row stays on one line, the total at its end;
  - the terminal opened from the footer, `neofetch` and `ls` print the new lines, and nothing says GSAP;
  - the console was empty on all six.
- The dev server in the browser pane at the same widths, before the build: the same measurements.

## Not verified

- Real phones and screen readers.
- Widths between 375 and 640 px other than by reasoning: below 640 the total takes its own line whatever the width.

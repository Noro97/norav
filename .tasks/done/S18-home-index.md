# S18: The work index comes alive

**Status:** done, 2026-12-11. Nothing ran on production, and the site's version 38 is unchanged. The code is in this session's PR.
**Origin:** `docs/plan/prompts/S18-home-index.md`. Started from S17's after-deploy session as "проверь что идет дальше, возьми ее, закрой все остальные сессии". The other webapp sessions were archived first.
**Branch:** `claude/s18-home-index`, from `main` at facdae2 (PR #180).
**Production at the start:** 46 migrations, version 38 (`api/health`).

## What was done

1. **`useHoverClip`** (`src/hooks/useHoverClip.ts`), tests first, 14 tests:
   - It puts a `<video>` in the page only on the first hover or keyboard focus that may play it.
   - It plays the clip muted and inline, and pauses and rewinds it on leave.
   - It keeps playing while either a pointer or focus is still on the card.
   - It does nothing for a tap, a device without a fine pointer, reduced motion or Save-Data.
   - The focus a click or a tap gives the link doesn't count: a press is under way until `pointerup`.
   - The Lab cards use it too. The gate is `mayMoveOnHover()` in `src/motion/hoverMotion.ts`, shared with the schematics.
2. **Schematics.**
   - **Modules.** The diagram kit's run schedule and its specs without labels moved to `src/diagrams/kit/schedule.ts` and `specs.ts`, so a drawing with no words loads neither language.
   - **Drawing.** `<Schematic>` draws a case study's diagram small, from the same spec: zones, edges and nodes, `aria-hidden`, in the prerendered row. `mainRun` picks the longest run that is neither refused nor down, and `schematicPace` fits it into about two seconds.
   - **Motion.** It is a chunk of its own, `src/diagrams/schematic/motion.ts`, loaded through `Enhance` with `when={mayMoveOnHover}`. A mouse coming onto the row, or keyboard focus reaching it, runs the packet once and lights each step it lands on. A step visited again before its glow fades stays lit (`glowFrames`).
   - **Data.** `WorkCard.diagram` carries the id its page's `case_study` block names.
3. **Recordings.**
   - **The script.** `npm run record:demos` (`scripts/record-demos.mjs`, pure parts in `scripts/recording.mjs` with 12 tests) opens each live demo on the built site in the system Chrome. It scrolls until the widget mounts, uses it with real clicks and keys, and records it over the DevTools screencast. It cuts the widget out at 16:10 below the fixed header.
   - **Encoding.** Each take is encoded at 640×400, 24 fps, 5 s into WebM (VP9) and MP4 (H.264, faststart), each at the least compression that fits in 400 KB, plus a WebP poster of the first frame. A take is encoded in a scratch folder and replaces the committed files only once every format fits.
   - **Shared launcher.** Its Chrome launcher, `scripts/devtools.mjs`, is shared with `motion:check`.
   - **The clips.** Four live demos have a clip, in `public/assets/work/*-v1.*`:

     | Demo | WebM | MP4 | Poster | What it shows |
     | --- | --- | --- | --- | --- |
     | NexusRoute | 43 KB | 47 KB | 11 KB | The map, then Run Stress Test |
     | OmniGrid | 69 KB | 74 KB | 20 KB | Typing "Busan", then sorting by Status twice |
     | FilterGraph | 28 KB | 37 KB | 11 KB | Clothing, Sports, Clothing, Home |
     | MerchForge | 40 KB | 46 KB | 16 KB | Mug, a colour, the premium switch, Hoodie |

4. **Work rows** (`WorkIndex.tsx`, `workClips.ts`):
   - **Layout.** A row with a picture reserves a 16:10 box under its title, at most 320 px wide. A row whose page has neither picture has no box. The rows gained no words.
   - **Case study rows** draw their schematic.
   - **Live demo rows** show the lazy poster, and `DemoClip` fades the video in over it at `duration-quick` once it plays, WebM first.
   - **Tests.** `workClips.test.ts` checks that each of the four demos has a clip and that every file exists and is within 400 KB.
5. `docs/DESIGN_SYSTEM.md` has "Work index pictures" under Diagrams.

## Measured

All local, on the build of a99f087 with the CMS refused, unless it says otherwise.

- **Lighthouse**, mobile, median of 5:

  | Page | Perf | LCP | CLS | Transfer |
  | --- | --- | --- | --- | --- |
  | `/` | 100 | 0.80 s | 0.004 | 290 KB |
  | `/ru/` | 100 | 0.82 s | 0.000 | 323 KB |
  | `/work/` | 100 | 0.79 s | 0.000 | 317 KB |
  | `/ru/work/` | 100 | 0.78 s | 0.029 | 344 KB |

  `/` and `/ru/` match the 0.78 and 0.79 s in "Baseline, 2026-12-08, home LCP". The `/ru/work/` CLS was there before this change: see "Follow-ups".
- **`motion:check`** on `/`, `/ru/`, `/work/` and `/ru/work/` at the four widths, with and without reduced motion:
  - 32 of 32 ok, plain and with `--hold-ms 3000 --hold /assets/work/`.
  - Holding the posters moved nothing.
  - Holding `/assets/diagrams-` on all four paths passed too.
  - On `/work/` at 1440 and 1024 the only shifts are font swaps of 0.0008 and 0.0012 at about 40 ms. Production `/work/` shows larger ones, 0.0057 and 0.0026.
- **Clips**, checked over CDP in our own Chrome (`clip-check`):
  - No WebM or MP4 is requested before a hover or focus, on any page or width.
  - A mouse at 1440 px plays the WebM at full opacity, in English and Russian.
  - Reduced motion puts no video in the page, and neither does touch at 375 or 320 px.
  - Keyboard focus plays it, 4 of 4, once Chrome's focus emulation is on.
  - No sideways scroll.
- **Budgets:**
  - The entry is 103.4 KB gzip of 104.6.
  - CSS is 15.6 KB of 17.0.
  - `chunks:check`: 51 lazy chunks, all within their limits. The schematic's motion is 957 bytes gzip.
  - `prerender:check`: 26 routes, no problems.
  - `dist/work` and `dist/ru/work` reference the four posters, about 58 KB, and no video.
- **Tests:** 95 files, 875 tests on the last commit, with `tsc` and lint clean. The budgets above were measured again on that build and hadn't moved.

## After the merge

- **The merge.** PR #181 merged as e71e845 on 2026-12-11 at 07:33 UTC, with every check green, and Vercel deployed it. `health` still read 46 migrations and version 38. norav.dev/work/ carries the four posters.
- **It merged late.** The `merge-when-green` label went on after CI had started. The merge job saw no label and exited, and a label doesn't run it again. Re-running that one job merged it.
- **`measure:live`, two reads:**
  - `/` 1.00 and 1.00 s; `/ru/` 1.01 and 1.02 s, on D11's line.
  - After S17 they read 0.98 and 0.95 s, and 0.95 and 0.96 s.
  - After S16, `/ru/` read 1.02 and 1.01 s.
- **Three more Lighthouse runs on production:**
  - `/` read 0.95, 1.00 and 0.95 s; `/ru/` read 1.01, 1.00 and 1.00 s.
  - No run requested a poster, a clip or a diagram chunk.
  - The only weight S18 put on the first load is the three inline schematics on the home page: 1.3–1.4 KB gzip of HTML, about 7 ms on Lighthouse's throttled link.
  - The readings sit within the spread live medians have shown since S16.

## Found and fixed while checking

- **The first takes showed the site's header.** `frameBox` now takes the header's height as `top` and keeps the cut below it.
- **Framing.**
  - The widgets mount lazily, so the recorder scrolls in steps until its frame's elements exist.
  - MerchForge is recorded at 1100×900, where its controls and preview fit one 16:10 frame.
- **The browser pane looked empty.** A hidden pane never loads lazy images, and twice the `site-built` server on 4173 had died without a word (`curl` read `000`). The checks that need images or focus run in our own headless Chrome, and each run starts with a `curl`.
- **Focus first seemed not to play.** Headless Chrome has no window focus, so `element.focus()` fires no `focus` event until `Emulation.setFocusEmulationEnabled` is on.

- **The `motion-check` skill is gone.** S14 wrote it in its worktree, where `.claude/skills/` is gitignored, and it never reached the main checkout. "Checking motion" in `docs/DESIGN_SYSTEM.md` no longer calls itself that skill, and it gained the `curl` step and the own-Chrome checks above.

## Review

- **`ecc:code-reviewer`** found no CRITICAL or HIGH issues.
  - **MEDIUM, fixed:** the focus a click gave a row kept its clip playing after the mouse left. That is now `pressing`.
  - **LOW, fixed:**
    - glow offsets that went back in time on a step visited twice;
    - `close()` hanging on a Chrome that had already exited;
    - no error when the DevTools socket can't open;
    - the scratch folder leaking when Chrome fails to start;
    - an unawaited screencast ack;
    - a take that never fits overwriting the committed clip;
    - a mistyped `--only` silently recording nothing.
  - **LOW, kept:** the clip version lives in both `record-demos.mjs` and `workClips.ts`. The design note says a new take changes both.
- **`ecc:react-reviewer`** found no CRITICAL or HIGH issues.
  - **MEDIUM, fixed:** Save-Data now gates the schematic, as it does the clip. A tap that focuses a row loads nothing.
  - **LOW, kept:**
    - If a content refresh adds a case study row while the block stays mounted, that row's schematic doesn't move until the next page load. That is rare, and it loses only the hover motion.
    - A clip that fails to load stays at opacity 0 over its poster, which is the same picture.
- **`review-animations`**, applied by hand: approve.
  - The clip's fade matches the Lab card's, 150 ms between identical frames.
  - The schematic is gated like the clip.
  - The brief allows hover and focus motion here.
- **`break-ui`**, through tests: an unknown diagram id draws nothing, an unpublished page has no box, and long titles still break.

## Decided

- **Keyboard focus moves a row only on a device with a fine pointer.** `mayMoveOnHover` decides for both triggers. A tablet with a keyboard and no trackpad gets the still: the motion is decoration, and one gate is simpler to reason about than two.
- **The clip plays only while held,** and rewinds on leave, so the poster and the paused video are the same frame.
- **The schematic runs the longest run that ends well,** not the case study's first run, so the row shows the system working.
- **Clips at 640×400 and 24 fps.** 640 is twice the box's widest, and every take fits 400 KB with room to spare.

## Follow-ups

- **`/ru/work/` shifts by 0.028 on phones, before and after S18.**
  - Lighthouse mobile measured CLS 0.029 locally.
  - A 412×823 emulation at DPR 1.75 on production `norav.dev/ru/work/` shows the same shift: the list moves up 45 px at about 1.4 s.
  - The cause is the Russian `h1`, set in Inter Tight 900, re-wrapping when its Cyrillic face arrives. The pages preload no font.
  - `motion:check` at 375 px reports it as 0.0001, because localhost serves the font before the first paint.
  - A fix is a preload of that one face on Russian pages, or a fallback metric override. It belongs to S20 or S23, with a check that holds the font back.

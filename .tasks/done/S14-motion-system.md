# S14: Motion system

**Status:** done, 2026-12-06. Version 36 unchanged; nothing ran on production.
**Origin:** `docs/plan/prompts/S14-motion-system.md`, started by S13 (D24).
**Branch:** `claude/xenodochial-albattani-c3777f`, rebased on `main` at 4d2cb18 (S13, PR #169).
**PR:** #170, with `merge-when-green` and Auto-fix on.

## What was done

1. **Motion tokens** in `packages/design-tokens/tokens.json`, in DTCG form:
   - durations `instant` 100, `quick` 150, `base` 300 and `slow` 500 ms;
   - easings `arrive` and `linear`;
   - the reveal's 8 px rise, 60 ms step and four steps.

   The generator writes them three ways: as CSS variables, as Tailwind's `duration-*` and `ease-arrive`, and as numbers in a `motion` export for Web Animations and timers. These now read them instead of typing the values:
   - `index.css`'s reveal, press and view transition;
   - `useReveal`'s stagger;
   - the `duration-150`, `-300` and `-500` classes in twelve components;
   - one framer-motion duration in `ProductDetailModal`.
2. **`src/motion/`:**
   - `canRunHeavy()`;
   - `useMotionPreference()`;
   - `Enhance` and the waits it chains (`schedule.ts`);
   - the `MotionModule` contract (`types.ts`): `start(root, { mode })` returns `{ play, pause, stop }`.

   Each module that moves something is in `src/motion/lazy/`, a chunk of its own.
3. **A Motion section in `docs/DESIGN_SYSTEM.md`:**
   - the tokens;
   - when to animate;
   - static first;
   - `Enhance` and its contract;
   - the gentle form and its test;
   - the budgets;
   - "Checking motion".

   `milestone-3.md` now says that a module under `Enhance` gives its own gentle form. The earlier `data-motion="gentle"` attribute is gone from it.
4. **`src/__tests__/dead-classes.test.ts`.**
   - `class-sources.ts` reads every class the source puts on an element from the TypeScript AST. It follows constants, imports, maps, conditionals and function returns.
   - The test compiles the classes with the stylesheet and fails on any with no CSS that no code selects.
   - It found one, `post-page` in `PostPage`, which is gone.
   - Two classes are allowed with a reason: `group` and `peer`.
5. **The hero drawing, "Systems under the interface".**
   - Four isometric planes as inline SVG in the prerender. It is `aria-hidden` and has no words.
   - From 1024 px it sits beside everything under the thesis. Below that it is `display: none`.
   - Its code, with `Enhance` and its schedule, is a lazy component, `SystemsStack-*.js` (1.8 KB gzip). The prerendered markup stays until it comes. A visit from another page holds the drawing's box meanwhile.
   - The motion chunk, `motion-systems-stack-*.js`, is 1.2 KB gzip. Once loaded, a request drops in, lands on each plane on the way down, and passes back up once.
   - Under a fine pointer, the layers part on hover after the request has gone.
   - Gentle: the stylesheet parts the stack from the first paint, and hover only lifts the outlines.
6. **Proof that it costs nothing.** The figures are in `STATE.md`: "Entry bundle, 2026-12-06, S14" and "Baseline, 2026-12-06, S14".
7. **`npm run motion:check`** (`scripts/motion-check.mjs`, no dependencies), and the `motion-check` skill:
   - The skill is in the worktree's `.claude/skills/`, with a "Written for this repo" row in its `SOURCES.md`.
   - It still has to be copied into the main checkout. A hand-over note in the shared notes folder says how.
   - The same steps are "Checking motion" in `DESIGN_SYSTEM.md`.

## How it was verified

- **Node 26, the site's commands:**
  - `tsc` and lint;
  - 612 tests, up from 549;
  - the Vercel-like build;
  - `size:check`, `chunks:check`, and `prerender:check` on 26 routes.
- **Tests first:**
  - `canRunHeavy` on a fake navigator.
  - `Enhance`:
    - it hydrates the server's markup with reduced motion on and off, under StrictMode, with no recoverable error;
    - a reduced-motion reader who hydrates a loaded page with the drawing on screen gets one start, gentle;
    - nothing loads before `load`, off screen or before idle;
    - it loads once under StrictMode;
    - `gentle` reaches the module;
    - it plays only on screen in a visible tab;
    - it stops on unmount, and never starts after one;
    - a failed chunk keeps the drawing;
    - the `when` gate holds.
  - The systems stack, full:
    - the path;
    - one run only;
    - hover parts the stack, but only once the request has gone;
    - a touch screen gets no parting.
  - The systems stack, gentle: nothing moves.
  - `stop`, and a browser without Web Animations.
  - The generated tokens.
  - The class reader, 16 cases.
  - The hero: the H1's classes untouched, and the drawing after the words, `aria-hidden`, in a box its viewBox reserves. Before its chunk comes, a fallback holds that box.
  - `/` prerendered and hydrated: the drawing hydrates in place, with no recoverable error.
  - `chunks:check` fails if `src/components/sections/hero/` reaches the first page.
- **`npm run motion:check`**, the last run on 02eb84d:
  - `/` and `/ru/` at 1440, 1024, 375 and 320 px;
  - reduced motion off and on;
  - plain and with `/assets/motion-` held 3 s.

  Results:
  - every line was ok, with an empty console;
  - nothing on the first screen moved between the reads;
  - no chunk was fetched below 1024 px;
  - the font-swap shifts on phones match `main`'s build to the digit.
- **CI's first run failed `size:check`.** The entry read 104,544 bytes of gzip on a Mac and over 104,600 on CI, for the same file. The drawing became a lazy component, and the entry went to 103.3 KB gzip. On that build:
  - `motion:check` was all ok plain, with the motion chunk held, and with the drawing's chunk held 3 s;
  - Lighthouse read the same medians;
  - the hover check passed again.
- **Lighthouse**, local, mobile and desktop presets, three runs each, against `main` built the same way: the same LCP and no more CLS. The table is in `STATE.md`.
- **The LCP element** is the thesis, except on a phone-width `/ru/`, where it's the subtitle `p.mt-8`. It's the same on `main`.
- **Hover during the request, in headless Chrome at 1440 px:**
  - mid-trip, the top plane stays at 0;
  - after it, the top plane parts to −21 px;
  - on leave, it closes.
- **Reviews:**
  - `review-animations` on the hero: approved, after two changes. The packet entered by fading only, and now drops in by the reveal's distance. The outlines faded on a linear curve, and now use `arrive`.
  - `/ecc:code-review` found nothing critical. It found that the request could land beside its ports if the reader hovered during it (fixed), that `start()` ran past 50 lines (split), and that `motion:check` could wait forever on a page that never loads (it now fails after 30 s).
  - `/ecc:react-review`, with the React and TypeScript reviewers: nothing critical or high. Fixed:
    - `motion:check` crashed when a CMS answer came after its page had closed, and hung when Chrome went away;
    - the token generator took a duration in seconds as milliseconds, and now refuses any unit but ms and px;
    - the class reader threw on `classList.toString()`;
    - the hydration case above was untested.
  - Kept as they are:
    - `Enhance` doesn't catch a throw from a module's `start`. That would be a bug in the module: unhandled, it shows as a console error, which `motion:check` fails on, while caught it would hide. The static drawing stays either way.
    - A change of `mode` restarts `Enhance`'s effect. That's intended: turning reduced motion on mid-session has to stop the full motion.
    - `watchOnScreen` has no guard for a signal that's already aborted, and a device that switches between touch and a mouse keeps the hover it started with. Neither can happen today.

## Departures from the brief

- **Beside everything under the H1, not beside the H1.** At 1024 px the Russian thesis reaches about x = 890. A column beside it would have rewrapped the H1, which is the LCP element. The drawing sits in a grid with the subtitle, buttons and availability line instead, and the H1 keeps its width.
- **Hidden below 1024 px, not left out.** The prerender doesn't know the width, so the markup ships at every width and is `display: none` below 1024 px. `Enhance`'s observer never sees a hidden element, so its motion is never fetched there.
- **`display: contents` below 1024 px.** The grid's two wrappers changed `/`'s font-swap shift at 375 px from 0.0179 to 0.0185, though the drawing is hidden there. As `display: contents` below 1024 px, they leave the narrow layout exactly as it was.
- **The LCP element on a phone-width `/ru/` is the subtitle,** not the thesis, on `main` as on this branch.
- **The drawing's code is a lazy chunk, not in the entry.** The prompt put the scheduling half in the entry. With the drawing there too, CI read the entry past its limit. Below 1024 px the drawing's chunk still comes as the page hydrates, 1.8 KB gzip, because React renders it at every width. Its motion never does.
- **The view transition went from 280 to 300 ms,** the `base` token. The plan has no 280.
- **The motion check is a tracked script, not commands in the skill.** The skill lives only on the owner's machine. `npm run motion:check` works in any checkout, and the skill and "Checking motion" both call it.
- **The skill isn't in the main checkout yet.** A worktree hook refuses writes there. See the hand-over note.

## Progress

- Production on 2026-12-05: 44 migrations, version 36, published 2026-12-04 16:57 UTC.

## Follow-ups

- **Older motion off the tokens:**
  - `.glass-card`'s `transition: all 0.4s` on its own curve;
  - `duration-200` in three components and `duration-600` in one;
  - `ModalShell`'s 0.2 s.

  These are in the Tech debt register for S23's sweep.
- **The CI-only font-swap CLS** on the hero's subtitle (0.022 on `/`, 0.090 on `/ru/`) is still open. S14 didn't add to it. Metric-matched fallback faces would remove it.
- **The English hero subtitle in version 36 ends in a space.** HTML collapses it, so nothing shows. Trim it at the next publish that touches the hero.
- **The entry has about 1.2 KB of gzip left on CI** (1,326 bytes on a Mac). The next thing on the first page needs room made for it first.

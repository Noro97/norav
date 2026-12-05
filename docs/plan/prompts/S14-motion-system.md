# S14: Motion system

You're building the motion system every Milestone 3 visual uses, and proving it with one drawing in the hero. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and `.tasks/done/S13-guardrails.md`
- `docs/plan/README.md`: D5, D11, the Milestone 3 rules and the Definition of done
- `docs/plan/milestone-3.md`: "Principles" and the Hero row of "One idea per section"
- `docs/DESIGN_SYSTEM.md`, `packages/design-tokens/`, `src/hooks/useReveal.ts`, `src/hooks/useReducedMotion.ts`, `src/lib/motion.ts`, the reduced-motion rules in `src/index.css`, `src/components/sections/HeroSection.tsx`

## 2. Where we are

- Motion today: `useReveal` (a 300 ms fade with an 8 px rise, 60 ms apart, four steps at most, only below the fold), `useInViewOnce`, `useReducedMotion`, a global reduced-motion clamp in `index.css`, and framer-motion in two widgets with their spring presets in `src/lib/motion.ts`. The easing `cubic-bezier(0.22, 1, 0.36, 1)` is typed by hand in several places.
- The design tokens hold colour and type, no motion.
- `colour-classes.test.ts` catches a colour utility nothing defines. Any other class nothing defines compiles to nothing, unnoticed (Tech debt register).
- The hero is type only. Its thesis H1 is the LCP element. On CI's runner the subtitle under it shifts when the web fonts swap in: CLS 0.022 on `/` and 0.090 on `/ru/` (Tech debt register). Don't add to it.
- **S13 left room and budgets.** The figures are in `STATE.md`, "Entry bundle, 2026-12-05, S13".
  - The entry is 103.0 KB gzip of 104.6, so the scheduling half has 1.5 KB.
  - `npm run chunks:check` fails if the first page reaches anything in `src/motion/lazy/`.
  - It holds any chunk split from a module under `src/motion/` to 3 KB gzip, and the build names that chunk `motion-*.js`.
  - Measure on `VITE_CMS_URL=https://cms.norav.dev npm run build`, the build Vercel ships. `size:check` refuses any other.
- S13's `npm run measure:live` after its merge is in a comment on PR #169. Copy it into `STATE.md`'s "Baseline, 2026-12-05, S13".

## 3. Goal and principles

- One way to add motion: tokens for its numbers, `Enhance` for when it loads, `canRunHeavy()` for whether it may, and a gentle form under reduced motion.
- The hero drawing shows the system working, and costs the LCP nothing.
- Under reduced motion, fewer and gentler changes, not none (D5).

## 4. Reference

- **ECC:** `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`.
- **Skills:** `emil-design-eng` and `animation-performance` before writing motion; `review-animations` on the result, read from `~/Desktop/projects/webapp/.claude/skills/review-animations/SKILL.md` because it doesn't start by itself; `accessibility` for the gentle forms. D5 and "static first" win over any of them: nothing above the fold starts invisible.
- Headless Chrome as in `RETRO.md`'s tool notes, for motion checks with reduced motion emulated.

## 5. Rules

"Session rules" and "Milestone 3 rules" in `docs/plan/README.md` apply. No new dependency. Nothing runs on production, and nothing published changes.

## 6. Tasks in order

1. **Tokens.** Add a motion group to the design tokens in DTCG form: durations `instant` 100, `quick` 150, `base` 300 and `slow` 500 ms; easings `arrive` (`cubic-bezier(0.22, 1, 0.36, 1)`) and `linear`; the reveal's 8 px rise, 60 ms step and four steps. Generate them the way colours are generated, and replace every hand-typed copy of the same value.
2. **`src/motion/`.** Tests first.
   - `canRunHeavy()`: false under reduced motion, Save-Data, a 2g or slow-2g connection, `deviceMemory` or `hardwareConcurrency` below 4, or no WebGL2. A pure function of what it reads, so it can be tested with a fake navigator.
   - `useMotionPreference()`: `full` or `gentle`.
   - `Enhance`: renders its static child on the server and on the first client render, then loads its motion module as its own chunk after `load`, on idle and once the element is near the viewport. It pauses the motion off screen and in a hidden tab. Its tests prove hydration matches, nothing loads before `load` or while off screen, and `gentle` reaches the module. `src/i18n/__tests__/hydration.test.tsx` already prerenders a page and hydrates it in one jsdom realm; `RETRO.md` ("The server and the browser renderer don't share a process cleanly") says what that takes.
   - Only the scheduling half sits in the entry. The rest lives in `src/motion/lazy/`, which `chunks:check` keeps off the first page, and loads as a `motion-*.js` chunk inside its 3 KB budget. A motion module placed anywhere else falls under the 40 KB "any other" budget unseen, so keep it there.
3. **Policy.** A Motion section in `docs/DESIGN_SYSTEM.md`: the tokens, when to animate and when not to, static first, `Enhance`, the gentle form and its test, hover under `(hover: hover) and (pointer: fine)`, keyboard shortcuts never animated, and the budgets.
4. **Dead classes.** A test that compiles every class in `src/` with Tailwind and fails on one that produces no CSS, with a short, commented allowlist for hook classes like `story-part` that are meant to have no rule. Fix or remove what it finds.
5. **The hero drawing.** "Systems under the interface", as `milestone-3.md` describes: an isometric stack of four planes beside the H1 from 1024 px, inline SVG in the prerender, `aria-hidden`, in a box reserved so nothing shifts. Through `Enhance`, after `load`: a request packet travels down through the planes and back once, and under a fine pointer the layers part on hover. Gentle: static, layers parted. Below 1024 px it isn't rendered. It has no words.
6. **Prove it costs nothing.** The LCP element is still the thesis, Lighthouse on `/` and `/ru/` matches S13's baseline, the entry is inside its budget, and the motion chunk inside its own. Check at 1440, 1024, 375 and 320 px, reduced motion on and off, English and Russian, with the motion chunk held back to show no shift (the delay proxy in `RETRO.md`'s tool notes), on `site-built` with an empty console. Lighthouse CI holds `/` and `/ru/` to their own LCP limits in `lighthouserc.json`, so a regression fails the PR. Then `review-animations` on the hero.
7. **A `motion-check` skill** in `~/Desktop/projects/webapp/.claude/skills/`, recorded in `SOURCES.md`: the checks from task 6 as a procedure, with the headless Chrome commands that run them. The folder is gitignored, so the same steps also go in the Motion section of `DESIGN_SYSTEM.md`, where a cloud session can read them.

## 7. At the end

- Move the task file to `.tasks/done/`. Update `STATE.md` and `RETRO.md`, and close the dead-class entry in the Tech debt register.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S15, edit `prompts/S15-diagram-kit.md` in this PR.
- Open the PR with `merge-when-green` and turn Auto-fix on. After the merge, run `npm run measure:live` and record it.
- Start S15 as D24 says, with the line `Read docs/plan/prompts/S15-diagram-kit.md and follow it.`

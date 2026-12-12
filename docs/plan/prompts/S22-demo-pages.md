# S22: Demo pages

You're giving the demo pages a drawing of each widget while it loads, mounting widgets only when they're near, and fixing `/work/proof`'s LCP. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md` (the baselines for `/work/proof`), `.tasks/RETRO.md`, and `.tasks/done/S21-covers-and-translations.md`
- `docs/plan/README.md`: D4, D11, the Milestone 3 rules and the Definition of done
- `docs/plan/milestone-3.md`: the Demo pages row and improvement 6
- `src/components/sections/WidgetPlaceholder.tsx`, the four widgets, `ProofWidget.tsx`, `src/content/blocks.tsx` (`inBrowserOnly`), `lighthouserc.json`

## 2. Where we are

- A widget renders only in the browser. Until it does, `WidgetPlaceholder` holds its place.
- `/work/proof`'s LCP was 2.14 s at the S8 baseline: the widget replaces its placeholder, and that counts as the LCP.
- Lighthouse CI checks four routes since S13, not `/work/proof`.
- The entry chunk has 698 bytes of gzip left after S21. A blueprint's drawing code must stay out of it: either in the widget's lazy section chunk, or drawn by the build as S21's post covers are (`src/content/post-cover.ts` runs only in `entry-server.tsx`, `prerender.mjs` writes the SVG, and the page carries only its path). A drawn `<img>` of the final size in the first screen becomes the LCP element and arrives in one small request. On the post at 1440 px, LCP was the cover at 0.54 s on Lighthouse's desktop preset.

## 3. Goal and principles

- While a widget loads, the reader sees a blueprint of it: its frame, its panels and its controls, drawn in code at its final size, so its arrival changes nothing around it.
- A widget below the first screen loads when it comes near, not before.
- `/work/proof` reaches its LCP from prerendered content, under 1.5 s on the mobile preset.

## 4. Reference

- **ECC:** `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`.
- **Skills:** `core-web-vitals` first, `performance`, `emil-design-eng` for the blueprint-to-widget change, `accessibility`, `review-animations`, and the `motion-check` procedure.

## 5. Rules

"Session rules" and "Milestone 3 rules" in `docs/plan/README.md` apply. Nothing runs on production.

## 6. Tasks in order

1. **Measure first:** Lighthouse, mobile preset, median of 3, on `/work/proof` and the four `/demos/*`, on `site-built` and live. Find what each page's LCP element is.
2. **Blueprints**, tests first: one SVG per widget, at the widget's final size at each breakpoint, in the prerendered HTML, `aria-hidden`, with the widget's name for screen readers as today. The widget fades in over it once it mounts. Gentle: it appears without the fade.
3. **Mount on visibility.** A widget below the first screen mounts when it comes within a screen of the viewport. A widget in the first screen mounts as today.
4. **`/work/proof`'s LCP.** Make its LCP element prerendered content that doesn't wait on the widget, and prove it with the widget's chunk held back.
5. **Lighthouse CI.** Add `/work/proof`, with an LCP threshold from CI's median plus your recorded margin, no higher than 1.5 s.
6. **Check** with the `motion-check` procedure on all five pages, reduced motion on and off, English and Russian, with each widget's chunk held back: no shift when it arrives. Then open the PR and merge it.

## 7. At the end

- Move the task file to `.tasks/done/`, with before-and-after numbers. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S23, edit `prompts/S23-terminal-sweep-close.md` in this PR.
- After the merge, run `npm run measure:live` and record it.
- Start S23 as D24 says, with the line `Read docs/plan/prompts/S23-terminal-sweep-close.md and follow it.`

# S32 close: Milestone 4 done (2026-12-17)

After #279 merged, the owner asked to close the milestone with the glyph buttons named («Да, с кнопками»).

## What changed

- **Glyph buttons.**
  - MerchForge's `−`/`+` are named "Remove one"/"Add one" («Убрать один»/«Добавить один»).
  - FilterGraph's `<`/`>` are named "Previous page"/"Next page" («Предыдущая страница»/«Следующая страница»).
  - The owner approved the words. Each button is now `type="button"`, and a test reaches each one by its name.
- **Two blurs the sweep had missed.**
  - The screenshot lightbox now stands on solid black. With the blur gone, the page behind showed through a screenshot and its caption.
  - The testimonial cards lost their gradient, blur and coral (D5): they are flat on the card colour, and the quote mark is in the ink colour.
- **Records.**
  - "Baseline, 2026-12-17, Milestone 4 closed" in `STATE.md`, next to S23's.
  - The S32 row in `docs/plan/README.md`.
  - Section 2 of the prompt.

## What was checked

- tsc, lint, and 1688 tests.
- The build:
  - size: 219 bytes of JS gzip left and 194 of CSS;
  - chunks: 83;
  - prerender: 43 routes.
- `motion:check` at 320 px on every Russian route, with reduced motion off and on. Nothing scrolls sideways or moves. The console only shows the local CMS, which wasn't running.
- In the browser:
  - MerchForge in Russian, and FilterGraph's arrows in English;
  - the lightbox on `/ru/work/yerkir` in the pane, about 480 px wide, and on `/work/yerkir` at 1440 px, with an empty console.
- Lighthouse from #279's CI run, and `measure:live` twice.

## What's left

- Live LCP is 1.02 to 1.05 s, just past D11's 1.0 s line. Speed step 2 showed what would move it, and the owner chose to keep the page as it is.
- Done after the merge: the owner removed the `portfolio-kit` block from `eslint.config.js`, and a follow-up PR dropped its row from `design-system-lint.test.ts`.
- `/ru/contact`'s 0.05 shift at 1024 px is still open in the prompt.
- Not run: `/ecc:harness-audit` and `/ecc:learn-eval`, since CLAUDE.md lists the checks to run and these aren't among them.

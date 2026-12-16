# Headings, the hero and the case cards fit one screen (2026-12-16)

The owner said the hero, the case cards and the headings were too tall, and agreed to ten decisions in a grilling round:
- one screen each for the hero, the `/work` head and each case card, at 1440×900, 1280×720, 375×812 and 375×667;
- a heading scale a quarter smaller, which follows the screen's height too;
- the screenshot to the left of the words on a case card;
- Proof wide, with a compact drawing on a phone;
- section gaps a quarter smaller;
- case figures no taller than 75% of the screen;
- a carousel for "Screens from the work." (stage 2);
- the same words;
- review on before/after screenshots before the merge.

**What changed.**
- `tokens.json`: each heading size and `section-y` is `clamp(min, min(Xvw, Ysvh), max)`. `build.mjs` evaluates a tier at the width's term.
- The hero:
  - takes 94% of the screen from 1024 px, so the next section shows;
  - pads by the height;
  - sets the paragraph in the smaller size on a phone.
- Case cards: a 7/5 grid from 1024 px, with no panel over the band. A drawing keeps the width, its words under it in two parts.
- The judging queue's narrow layout is two columns of 112-unit boxes; its test now bounds it by 335 px, a 375 px screen's column.
- Case figures: `lg:max-w-[calc(75svh*var(--figure-ratio))]`, centred.

**Measured on the build.**
- At 1440×900 and 1280×720, the hero is 846 and 677 px, a card 464 and 411, Proof 614 and 609, and a case figure 707 and 572 with its caption.
- At 375×812, the hero is 711 (796 in Russian), and cards are 499–595 px. Proof is 781 (838 in Russian).
- At 375×667, the hero (705, 790 in Russian), the `/work` head and Proof's card are taller than the screen. That is the one screen the agreement misses.
- Checks:
  - tsc, lint, 1674 tests, build, `chunks:check`, `prerender:check` (45 routes);
  - `size:check`: CSS at 127 bytes of gzip left;
  - an empty console on the built pages in both languages.

**Left.** Stage 2: the carousel and opening a case figure full size, which share the lightbox. Stage 1 merges after the owner's yes.

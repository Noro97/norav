# About's portrait is an interactive card (2026-12-16)

The owner asked for this through the hub. Merge waits for his yes, then the production step.

**What changed.**
- **Images.** His two 1024 px photos are in `public/assets/img/portrait-{normal,matrix}-v1` as WebP at 400, 640 and 1024 px (q85, PSNR 43–44 dB against the JPEGs).
- **Card.** `RevealPortrait` with the controller ported from his `initRevealCard` (`src/lib/reveal-card.ts`). The mechanics are the same; the frame loop runs only while something moves, and unmount aborts every listener, disconnects the ResizeObserver and cancels the frame. The second photo loads on the first pointer or focus, or when idle.
- **Styles.** The card's CSS ships in About's chunk (`AboutHero-*.css`) and arrives with it, after the first paint. A blocking link put /about's LCP at 907 ms against 900 in CI. The head CSS keeps the 1:1 box and the photo's rounded corners.
- **Content.** About's photo stays one CMS field. When it is `portrait-normal-v1.webp`, the card finds the second photo beside it (`src/content/portrait.ts`); another photo is drawn still, in the same frame. Migration 0074 points About at the new photo, and only where it still shows the old one.

**Checked.**
- tsc, lint, 1682 site tests, db tests (524), the build, `size:check` (204 bytes of JS and 68 of CSS left locally) and `chunks:check`.
- `/about` and `/ru/about` at every 25 px from 375 to 1600: the card stays square, nothing overflows, the console is empty.
- With version 60's photo baked locally: hover, drift, press and hold, release, leave, Enter and Escape, all frame by frame. CLS 0.

**Left.**
- After merge: 0074 by the runbook, the next release, the snapshot PR, and a live check.
- Not checked: Safari and Firefox, and touch on a real phone.

# The About portrait rains while it is held (2026-12-18)

**What changed.**
- Holding the portrait on `/about` opens the dark photo over the whole card, as before, and now digital rain falls behind him until it is let go. It falls in from the top, and once let go it slows to a stop and fades over 800 ms while the dark photo closes at the same pace (the owner asked for a smooth start and stop). One colour, no settings, no dependency: `src/lib/matrix-rain.ts`.
- `portrait-matrix-backdrop-v1.webp` (3 KB) masks the rain to the photo's background, so it never covers him. It was cut from `portrait-matrix-v1.webp` with macOS's person segmentation. A new dark photo needs a new mask.
- A finger that stays put for 200 ms now opens the whole card too; a sideways drag still scrubs the small mask. `touch-action` went from `none` to `pan-y pinch-zoom`, so a swipe up or down that starts on the card scrolls the page, and a pinch zooms it.
- Under reduced motion the photo opens without rain.

**Checked.**
- `/about` and `/ru/about` at 1440 and 375 px in Chrome, with a real press and a touch: nothing is drawn before the press or once the fade ends.
- `motion:check` on both pages, the session's checks, 1707 tests.

**Left.**
- The owner said yes to the look on 2026-12-18. Not tried on a real iPhone or Android phone.

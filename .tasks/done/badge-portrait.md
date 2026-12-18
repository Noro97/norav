# About's portrait is a badge on a strap, 2026-12-19

The owner sent React Bits' Lanyard and asked for it in place of the photo on `/about`, as pictured but not copied word for word.

- **`BadgePortrait.tsx`** is the photo on a badge with the logo, hung from a strap with the logo on it. It swings in, can be dragged and thrown, and a click or Enter turns it over. The back has the second photo and the digital rain from the reveal card, which this replaces (`RevealPortrait`, `reveal-card.ts` are deleted).
- **No three.js:** the plan says it doesn't come back. `src/lib/lanyard.ts` is the physics, CSS turns the badge. The content is the same, so nothing is published.
- **Not taken from the sample:** the breeze that never stops, since motion over five seconds needs a way to pause it, and the "Try dragging" caption, which is new copy.
- **New strings,** heard by a screen reader only: "Turn the badge over", «Перевернуть бейдж».
- **On a phone** a finger going up or down over the badge scrolls the page; sideways takes the badge.

Checked: 1674 tests, types, lint, build, budgets, `motion:check` on `/about` and `/ru/about`, 320 to 1440 px, drag, throw, click, Enter and touch in Chrome, the look in WebKit, 60 fps on a CPU slowed four times. Not seen in Firefox or on a real phone.

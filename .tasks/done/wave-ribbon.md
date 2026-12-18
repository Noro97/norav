# The tools' ribbon waves, 2026-12-19

The owner sent React Bits' TextLoop and asked for it in place of the two running rows, as pictured but not copied word for word.

- **`TechMarquee.tsx`** draws one ribbon as an SVG path and sets the names along it. `src/lib/text-loop.ts` moves the text. No GSAP, and the block and its content are the same, so nothing is published.
- **Colour:** the ink, not the sample's violet, which isn't in the palette, nor coral, which is for actions and fought the hero's button.
- **The first screen** holds the whole ribbon from 1024 px. It is smaller on a phone.
- **Checked:** pictures from 320 to 3840 px; `motion:check` in both languages, shift 0.0008 at most; 60 frames a second with the processor slowed four times, about 2.5 ms a frame; the stop from the keyboard; reduced motion shows a list. Tests, lint, types, build, budgets.
- **Safari's engine,** through a small WKWebView script, found what Chrome didn't: `dominant-baseline` sat the words high, and letter spacing isn't in `getComputedTextLength`, so each lap jumped by 240 units. Both are gone, and a lap now matches to the pixel. In Chrome a lap is about 3 units off, once in 66 seconds.
- Not seen in Firefox or on a real phone.

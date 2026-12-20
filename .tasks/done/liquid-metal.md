# Buttons are liquid metal, cards a little glass

**Status:** 2026-12-20. The owner asked for every button on the site in the manner of johuniq's Liquid Metal Button on 21st.dev, and for a little "liquid" on the cards across the site.

**Changed.**
- Every button is a pill or a circle with a rim of chrome round a dark face, or a coral one for the action. The metal turns once as the page opens, then with the scroll, and runs under the pointer and the keyboard's focus. It is CSS (`.metal` in `src/index.css`), where the original draws a shader in a canvas for each button.
- Cards, panels and picture frames are a pane lit from the top left (`.glass`). Nothing is blurred: what stands behind a card is one flat colour.
- On the coral panel the dark button leads now, and the coral one is second.
- The 404's way home is the coral button. It was a green box in mono.
- "Metal and glass" in `docs/DESIGN_SYSTEM.md` has the rules. No script, no dependency, no migration and no new words.

**Checked.** The usual checks and `motion:check`. Every page at 1440 px and 375 px in one language or both, hover, press, keyboard focus, reduced motion and no JavaScript. Scrolling the home page at phone size with the processor slowed four times keeps 60 frames a second, with the styles and without them. The faintest text on the glass reads 4.7.

**Left as they were.** The profile icons in the footer and the contact block, which the owner wants without frames, text links with an arrow, and the tools' names in the stack.

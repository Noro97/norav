# The Lab has its logo, and liquid glass lands on it

**Status:** 2026-12-20. The owner sent the logo and asked for it on `/lab` as 21st.dev's Liquid Glass Logo Reveal, in place of the drawing there.

**Changed.**
- The logo is drawn as shapes over the owner's picture (`src/components/sections/lab/logo/geometry.ts`). Fewer than 1 % of its pixels differ, all along the edges.
- The glass is `src/gl/glass/`, from zanwei/glass-icon-reveal (MIT), which the 21st.dev component is based on. The component's own code sits behind a daily limit on the owner's account, so it wasn't used.
- `lab-index.svg` and `lab-index-still.svg` are gone, 215 KB of drawing. They are in the history.

- It plays once each time the logo comes on screen, and at a click. It doesn't loop beside the text.
- The title's text and the logo are two columns now. At 1024 px the description ran under the glass.

**Checked.** The built page at 1440, 1180, 1024 and 375 px and under reduced motion, with an empty console. Type check, lint, the site's tests, the build, the size, chunk and prerender checks.

**Left.** Below 1024 px there is no room beside the title, so a phone shows no logo, as it showed no drawing.

# God Rays behind the hero, 2026-12-19

The owner asked for Paper Shaders' God Rays as the home banner's background.

- **`src/gl/god-rays/`** is the original shader at its default preset and colours, Apache-2.0 with LICENSE and NOTICE beside it. No dependency. It comes after the page has loaded.
- **The portrait** had its dark background and hexagons baked in, which would have covered the rays, so the hero draws a cut-out of the same photo (macOS Vision's mask, the face untouched). The published path and `/about` are unchanged.
- **The words:** the rays are dimmed to 30 % under them and the muted lines are lighter. Measured over six moments at 1440, 820 and 375 px, every line keeps at least 5:1.
- Reduced motion, and a machine that can't hold the frames, get one still frame. No WebGL, or a software renderer, keeps the plain ground.

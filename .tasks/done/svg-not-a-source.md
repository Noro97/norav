# An SVG is not a source of classes, 2026-12-20

The owner's local site showed Vite's error screen: `ENOENT … public/assets/lab/lab-index.svg`, the drawing the Lab's logo replaced.

- **Cause:** Tailwind scans every text file for class names, SVGs included, and reports each as a dependency of `src/index.css`. Vite's dev server reads the SVGs among those to see whether to inline them, so one deleted under a running server failed the stylesheet, and with it every page, until a restart.
- **Change:** `@source not "../**/*.svg"` in `src/index.css`. The stylesheet is the same size.
- **Behind it** on `/about`: the main checkout had no `three`, added on 2026-12-19. Installed there; the lesson is in `RETRO.md`.
- **Checked:** deleting an SVG under a dev server gave 500 before the change and 200 after. Types, lint, 1,793 tests, build, size, chunks and prerender pass. The production build never had the error.

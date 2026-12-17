# S32 sweep, first PR (2026-12-17)

The owner said yes to the sweep's list. What changed:

- **Post links.** `useRouterLinks` reads `/.//about` as `/about`. Before, the path `//about` reached the router and `history.pushState`, which takes it for another host. A test fails on the old hook.
- **OmniGrid's table** has table roles. Each header is a column header with `aria-sort` and a button that sorts, and each shipment's ID is a button that opens it. A mouse still opens a row from anywhere on it.
- **Modals.** `ModalShell` moves focus into the panel, makes the page under it inert so Tab stays inside, names the dialog with words it already shows (the shipment ID, the product name), and gives focus back to the opener after the exit animation unless the reader has moved it. Before, a modal opened from the keyboard left focus on the page behind it. A focused table row scrolls in below the sticky header row. The default backdrop and the shipment modal's no longer blur.
- **Eyebrows.** The last `label-mono` eyebrows are gone from `LabTeaser`'s section, `Testimonials`, the work index's `rows` and the 404 page, with the gap they left. The footer's Lab card never had one. `/lab`'s own labels stay: they name its groups.
- **Confetti.** FilterGraph's checkout burst is the green scale, since D5 keeps coral for actions.
- **Cyrillic text fallback: 96.2 → 94 %.** Measured on the first screen (900 px) of all 13 Russian routes at 320, 375, 412, 768, 1024 and 1440 px, in the browser, the web face against the fallback at each size. Paragraphs whose line count differs: 25 at 96.2 %, 22 at 95.5, 17 at 95, 14 at 94.5, 8 at 94 and 8 at 93.5. Five of the eight at 94 % are OmniGrid's intro, which moves at every size tried.

**Checked:** tsc, lint, 1686 tests, build, size (JS 211 bytes of gzip left, CSS 109), chunks, prerender (43 routes). In the browser: OmniGrid at 1440 px sorted and opened by keyboard, the 404 page at 375 px in Russian, and the footer at 1440. The console's only errors are the local CMS, which isn't running.

**Left for the owner:** the four glyph buttons' names, and the `portfolio-kit` block in `eslint.config.js`. The block removals, baselines and the milestone's close are still S32's.

**Review.** A React review found nothing serious. Its modal points (no trap, no name, focus restore taking focus back) and the sticky header covering a focused row are fixed. Not done: OmniGrid has 100 tab stops, one per shipment, which a roving tabindex would cut to one.

**Decision.** `rows` stays as it is, and the default (owner, 2026-12-17, «Оставить как есть»).

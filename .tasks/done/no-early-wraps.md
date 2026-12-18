# No line breaks while there is room, 2026-12-19

The owner sent three screenshots of headings on two lines with empty space beside them and asked for the whole site.

- **Causes:** a `max-w` of 16 to 18 characters on every heading and 46 on the intros, `text-balance`, and the hero name set a word to a line.
- **Now:** headings and one-sentence intros take their column's width with `text-pretty`; running paragraphs share one measure, `max-w-[39.44em]`. The rule is in `docs/DESIGN_SYSTEM.md`, Typography.
- **Kept on purpose:** the footer's line (a sentence on each line), the clock's second line in the contact block (it reserves its height), the post's reading column.
- **Also:** Russian headings no longer hyphenate on a phone, and the hero clears the 72 px nav from 768 px.
- **The first screen** (the owner, same day): from 1024 px the hero is the screen less the ribbon's two rows, the words stand in its middle, and the portrait is smaller. Both rows show at ten window sizes from 1024 x 768 to 2560 x 1300.
- **The hydration test** failed twice on a busy machine with an act warning, not a mismatch. It loads its pages without the act environment now.
- **Checked:** a script compared each text's lines with what its free width needs, on 14 pages in both languages at 1440, 1024 and 375 px; what still wraps doesn't fit. The hero at nine widths, layout shift 0.0013 at most. Headings at 320 and 375 px in Russian. Tests, lint, types, build, budgets.

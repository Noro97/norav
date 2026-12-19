# The project cards are a stack, 2026-12-19

The owner didn't like the cards and picked the first of four components found on the web: "Stacking Cards" by vora-aryan (21st.dev, MIT).

- **The stack** (`WorkCards.tsx`, `work-stack.css`): a card docks under the header, the next comes up over it, and the rows with the titles stay in view. Home and `/work`, both languages.
- **Docking is CSS sticky**, so it needs no script. The easing back, the darkening and the picture's zoom are a lazy chunk (`src/motion/work-stack/`). No dependency: the original uses `motion`.
- **Not taken:** the original's eased mouse wheel. Scrolling stays the browser's.
- **The title is in the row only.** The original prints a name in the row and a headline under it; ours would have said the project's name twice.
- **The body's overflow is `clip`, not `hidden`:** `hidden` made it a scroll box of its own, and nothing on the site could be sticky.
- **The CMS's picture side** is the right unless set, as in the original. No list had it set.
- The hover tilt stays on the demo tiles only; a card's picture comes a little closer instead.

Checked: the session's checks, the CMS and db tests, `motion:check`, 1440, 820 and 375 px, phone on its side, keyboard, reduced motion, WebKit. Not tried on a real phone.

# The footer no longer jumps on `/ru/contact`, 2026-12-18

- **What it was:** 0.054 at 1024 px. The two contact buttons need 448.6 px in Sofia Sans and have 450.6. The bold Cyrillic fallback was 4 % too wide, so the second button wrapped until the web face arrived, and everything below moved 62 px. The same pair did it at 375 px on six more pages, below the first screen.
- **The changes:** that fallback's size-adjust, 93 to 89.5 % (`src/styles/fallback-fonts.css`), and 16 px of room for the button row in the page's margin from 1024 px up (`ContactCTA.tsx`). The size alone was not enough: the Latin and Cyrillic files land one at a time, and with one of each the pair was too wide again. The finished page looks the same.
- **Measured:** 13 Russian routes at twelve widths, in the web face and in the fallback. 13 of 156 views changed height at the swap before, none after.

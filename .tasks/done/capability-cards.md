# The "What I do" cards are shorter, with the owner's pictures

**Status:** 2026-12-20, the owner's ask on a screenshot. Code and four files only: it goes live with the merge, with nothing to publish.

**Changed.**
- The small outlined icons, the numbers 01 to 04 and the 320 px minimum height are gone. At 1440 px the cards are 239 to 258 px high.
- Each card has a picture the owner generated from this session's prompts (`public/assets/capabilities/`, 12 to 14 KB each). They are recorded in `docs/plan/asset-prompts.md`, section 6.
- The block's `icon` field now names the picture: `layers`, `database`, `gauge`, `users`. Any other name draws a card without one. A test fails when a name has no file.

**Checked.** The site's tests, type check, lint, build, and the size, chunk and prerender checks; the CMS's tests and type check. The cards at 1440 and 375 px in both languages, and measured at six widths from 320 to 1440 px: pictures square, no heading cut.

**Watch.** CSS has under 100 bytes of gzip left before `size:check` fails, so the cards use gaps and sizes the site already had.

# Contact is simpler: no tiles, no clock, icons for the profiles

**Status:** 2026-12-20, the owner's three asks on screenshots. Live: the code with PR #318, the tiles with migration 0083 and version 71.

**Changed.**
- Migration 0083 puts Contact's `bento_grid` with the anchor `reach` in the Trash: open roles, UTC+4, three languages. The block type stays, since About uses it.
- The contact block, on the home page and `/contact`, lost the clock and the "Email me" button: the address is the link. `ContactTime`, `useMinute` and `local-time` are deleted. The block's five fields for them stay in the schema as `unedited`, so saved content stays valid.
- GitHub, LinkedIn and Telegram are icons there, as in the footer, and neither has a frame (`ui/ContactIcons.tsx`). Under the pointer the footer's turn coral and the contact block's turn light. Light on coral is 2.5:1, for the pointer only; at rest and in focus the marks are 6.6:1.

**Checked.** The site's, the CMS's and the schema's tests, type checks, lint, build, and the size, chunk and prerender checks. `/contact` at 1440 and 375 px in both languages, with the tiles and without them, and the contact block and footer on the home page at 1440. The console shows only the CMS refusing localhost, which a build with `VITE_CMS_URL` gets on any local server.

**Released.** The dry run on production matched the rehearsal on a copy, checksum and all: two changes, the `reach` block in each language. `/contact` was read live at 1440 px in English and 375 px in Russian, with an empty console. The main checkout had the owner's own change to `.claude/launch.json`; the owner said to go on with it there.

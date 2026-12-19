# What people I've worked with say

**Status:** 2026-12-19, the owner said yes to publishing two quotes.

**Changed.**
- The `testimonials` block is rebuilt in the current design: a topic, the quote, initials in a circle, name, role, company and a LinkedIn link. Side by side from 768 px, a swipe with dots below it.
- A quote with no name or no role isn't drawn, and the section needs two that have both.
- Migration 0081 puts it on the home page between the jobs and the contact block, in both languages, in the owner's wording.
- The gallery carousel's scrolling is now `useSnapTrack`, which both carousels use.

**Checked.** Type check, lint, the site's, the CMS's and the schema's tests, the size, chunk and prerender checks. The home page at 1440, 1024, 768, 375 and 320 px with an empty console; the arrow keys, the dots and a swipe at 375 and 320. No page shows the gallery carousel today, so only its tests cover it.

**Left.** A third quote waits for its author's role and profile. It is in neither the CMS nor this repository: a hidden card is still in the public snapshot.

**Good to know.** The stylesheet has about 100 bytes of gzip left. `preview_start` served the main checkout's old `dist`, not the worktree's.

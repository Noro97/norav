# A tab older than the deploy no longer goes blank

**Status:** 2026-12-19, found by the owner on norav.dev.

**The bug.** Each deploy renames the code files, and Vercel answers 404 for the old names. A tab opened before it asked for `/work`'s sections, got 404, and `lazy` threw. Nothing caught it, so React took the whole page down. It came and went because a page whose copy had changed too was already reloaded (`pageToDraw`); one whose copy was the same, or had come from the CMS, wasn't.

**Changed.**
- A section, a post, the 404 page or the terminal whose code can't be fetched reloads the address it is on (`src/content/redraw.ts`), once per visit and build. If the file still can't be fetched, the prerendered section stays.
- The hero's scene is decoration, so without its code the hero stands as it is.
- FilterGraph wrote its filters over the whole history entry, which would have lost the note that the page was already reloaded. It keeps the entry, and a preview's key, now.

**Checked.** Two builds behind a server that answers as Vercel does, swapped while the tab is open: links to `/work`, `/work#demos` and home, Back, an unknown address, the terminal, and a file that never loads; `/work` and contact in Russian and at 375 px too. Six of the first eight cases were blank before, none is now, and no page reloads more than once. Type check, lint, the site's tests, the size, chunk and prerender checks.

**Good to know.** A tab opened before this deploy still runs the old code: it needs one reload. The entry's limit went up by 100 bytes of gzip for this, to 104.9 KB, which leaves about 40 on CI: its gzip counts some 135 bytes more than the Mac's, so a pass here with less than that fails there.

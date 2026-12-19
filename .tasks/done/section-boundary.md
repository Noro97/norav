# A section that throws disappears alone

**Status:** 2026-12-19, after `stale-tab.md`, which covered code that can't be fetched.

**Changed.**
- Each section, the post and the 404 page sit in an error boundary (`src/components/OrNothing.tsx`). One that throws leaves nothing in its place; the menu, the footer and the other sections stand. React still reports the error in the console. It comes back when its content changes: in a preview a half-typed field can break a section, and the next keystroke mends it.
- The demos and the lightbox had a copy of that boundary each. They share this one.
- The entry's limit is 105.1 KB gzip, 200 bytes more, with the reason in `scripts/check-bundle-size.mjs`.

**Checked.** A section's file swapped in the browser for one that throws, on a page opened and on one reached by a link, in the footer, in a post and on the 404 page: blank before, standing now, and the reader can go on to the next page. Type check, lint, the site's tests, the size, chunk and prerender checks.

**Left.** The menu and the content provider have no boundary: there would be no page to show without them.

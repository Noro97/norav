# Content per page (2026-12-16)

**What changed.**
- Each language's snapshot is baked as a shell and one chunk per page (`vite-content-plugin.ts`, `packages/content-schema/src/content-split.ts`). The shell holds the settings, the collections, the chrome (`site`) whole, and a summary of every other page: what one page reads of another (title and search title, section types and anchors, a work card's fields, a work list's pages). The committed `snapshot.<locale>.json` and the CMS's document are unchanged, so every published version still bakes.
- The prerender preloads the route's shell and its own page. The client loads another page's chunk on hover, focus or touch, and on navigation it keeps the current page on screen until the chunk has come (`use()` inside the router's transition). A chunk that can't load reloads the address.
- `/ru` preloads 47.6 KB of copy where it preloaded 107.0 (17.4 KB gzip, was 31.4); `/` preloads 45.1 KB where it preloaded 90.4.
- `CONTENT_BUDGET` is now `shell` 48 KB / 17 KB gzip and `page` 20 KB / 7 KB gzip. `npm run size:check` holds every content chunk of the build to it, and the CMS publish dialog splits and measures the next publication the same way, showing each language's shell and largest page.
- The entry paid for the loader: the modulepreload polyfill is off and the share-card crop is worked out by the build (`cropOf` in `src/entry-server.tsx`), so the entry is 104.3 KB gzip, about 100 bytes under where it was.

**Checked.**
- tsc, lint, the site's tests (1671), the CMS's (694) with its typecheck and build, the build, `size:check`, `chunks:check`, `prerender:check`.
- Every route type (home, about, contact, work, a case study, a demo, writing, a post, lab, an exhibit, not found) at 1440 and 375 px in English and Russian. Each fetched only its shell and its own page, and the console had only the CMS's CORS refusal of localhost.
- Hover prefetch, cold clicks, back and forward, and the language switch, on `site-built`.
- LCP against the baseline build, at 4x CPU and Slow 4G: `/` 698 → 703 ms, `/ru` 733 → 728/756 ms, with TTFB equal. That is noise: the first paint is the prerendered HTML.

**Left.**
- The idle refresh still fetches a newer publication's whole document for the page's language, as before. It only runs when the CMS has a newer version.
- The post's body sits in the shell (about 6.7 KB in each language). A second post should load with its post rather than in the shell.
- The CMS dialog's shell measure reads about 2% short gzipped, because real hashes don't compress. The 90% warning covers it.

# CMS A4: live preview and click-to-edit

**Status:** 2026-12-14.

**Changed.**
- The page editor shows the site beside the form, in a panel with a divider that drags or moves with the arrow keys.
  - Phone 375, tablet 768 and desktop 1440, scaled to fit; EN or RU; open the whole draft in a new tab; close (P, the bar's Preview button or ⌘K).
  - The panel remembers whether it was open and its width and device (`norav-cms:preview` in localStorage). Under 1100 px it covers the form and starts closed.
  - Typing draws at once: the open section's values go to the frame by `postMessage` as a patch, and each save has the frame read the draft again. A translation's empty field shows the source text and a deleted row goes at once, as the site would draw them after the save.
  - Click-to-edit: hovering a section outlines it with its block name, a click opens it in the form and focuses its first field. The open section is outlined and scrolled to, and stays in view while late widgets and a width change move the page. The outlines keep their size at every scale.
- Posts, collections, Theme and Profile get the same panel on the page that renders them. A collection opens at the section listing its rows. Only the page editor patches as you type; the others redraw after each autosave.
- A panel key is scoped to its page (migration 0060, `preview_tokens.scope`): that page and the site chrome as drafted, every other page as published. It lasts 10 minutes, renews every 4 while the panel is open, and is revoked when it closes, moves or the tab goes. The Preview button's key is unchanged: no scope, 30 minutes.
- The site's embed mode is a lazy chunk (`src/content/embed/`), on only with a valid key, only in a frame whose parent is the CMS. Messages are checked by origin and source both ways. Links and forms in the frame do nothing.
- `vercel.json` sends `Content-Security-Policy: frame-ancestors 'self' https://cms.norav.dev` instead of `X-Frame-Options: SAMEORIGIN`; `vite.config.ts` allows `http://localhost:3300` in dev and preview only. The CMS's own CSP already had `frame-src` for the site.

**Checked.**
- Site: tsc, lint, 1504 tests, build with `VITE_CMS_URL`, size (JS 520 B of gzip left, CSS 262), chunks (the entry reaches nothing in the embed). CMS: 574 tests, typecheck, build. db: 397 checks.
- On `dev:local` against the local site, with a local account on the embedded database, at 1440 and 375: typing drawn before the save, click-to-edit, the three widths, RU, posts, a collection, Theme and Profile, an empty console. A short recording and stills are in the shared notes folder under `a4-recording`.
- Reviews: security (no critical, high or medium), React and general. Fixed from them: deleted rows, a translation's empty fields, a source edit seen from RU, a form in the frame, Try again when the site never answers (it also kept the old key), focus back to the Preview button, a stuck error after a renewal, the outlines' layout reads, an archived page for a collection.
- Production: backup, rehearsal (0060 applied, dry run 0 changes, `317a013f…`), 0060 applied before the merge, production dry run the same. Health: 60 migrations, version 47. Nothing released.

**Left.**
- After the merge: the live CMS frames norav.dev (session branches get no Vercel preview now, so this is the first place to see it).
- From the reviews, not done: a key isn't revoked when its owner signs out (it runs out in 10 or 30 minutes); the draft request carries the key in its query string, as the Preview button's always has; two admin tabs share the panel settings without hearing each other.
- Collection rows are edited in a dialog, so the preview updates when a row is saved. A draft post without a body isn't in the snapshot, so its page is a 404 in the preview until it has one (as before).

# The site's own bugs from the audit

**Status:** 2026-12-23, code only: no migration, nothing to publish.

**Changed.**
- The phone's menu closes on any choice, the current page's link and links out of the app included, and on the browser's Back. It used to open again on the way back.
- The page no longer scrolls behind an open picture. The lock is on `html`, whose overflow in `index.css` is the one the viewport takes; on `body` it did nothing. Arrows with a modifier are left to the browser.
- The 404 page sets its own language and tab title. In Russian it said `lang="en"` with an English title, and inside the app it kept the last page's.
- `vercel.json`'s redirects take a trailing slash (`/cv/`), written `{/}?`.
- A missing file under `/assets/` answers 404 with `no-store`, from `api/missing-asset.ts`. The header rule had it cached for a year.
- `$&` and the like in the copy no longer break the prerendered HTML.
- About's badge fetches no three.js with Save-Data on or on a weak machine.
- A manifest older than the build is ignored in production, so a publish can't step back for a moment.
- The terminal counts in proper plurals, and no longer takes `constructor` and `__proto__` for commands.

**Checked.** A test for each, seen failing first. The site's checks and the CMS's tests. 1440 and 375 px, English and Russian, on the built site. `vercel build` on a scratch copy, for the redirects and the rewrite.

**Good to know.**
- Vercel matches a `source` to the letter. A new exact redirect needs `{/}?`; `vercel-redirects.test.ts` says so.
- A header rule can't see the answer's status. A function's own `Cache-Control` wins over the rule.
- Left from the audit: the "Tags" label is English on a Russian post, since a Russian word for it is new copy (G3).

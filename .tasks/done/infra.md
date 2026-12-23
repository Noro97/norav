# The audit's infrastructure and security findings

**Status:** 2026-12-23, code only: no migration, nothing to publish.

**Changed.**
- **Old publications:** `/api/public/content` serves a past version only with its checksum. The number alone, or one that isn't a number, is a 404. The site always sent both.
- **Preview keys** go in `Authorization: Bearer`, so request logs no longer keep them. Signing out, ending a session and a new password end all of the person's keys. A panel open elsewhere gets a new one within four minutes.
- **`/api/chat`** answers 503 while `ask` is paused (`src/lib/ask.ts`), refuses other sites' pages and anything but JSON, and says 400 to a malformed body instead of failing.
- **Sign-ins:** twenty in fifteen minutes per address, whatever the emails, on top of five per email. Attempts older than a day are swept. There is no cap per account across addresses, on purpose: anyone could lock the owner out with it.
- **SVG uploads:** links may only stay inside the file. Prefixed elements, character references, animated links, `xml:base`, default attributes from a document type, XSLT, HTML inside and UTF-16 are refused.
- **`.gitignore`** covers every `.env*` but the examples. The repository is public.
- **Workflows:** CI reads only, and installs with `npm ci`. `claude.yml` named a model retired in June; it names a current one, and the action is pinned to a commit.
- **Dependencies:** `npm audit fix` without major versions.

**Checked.** The new tests fail on the old code. The CMS's, site's and schema's checks after a clean install. Two reviews: four ways past the SVG check, run in Chromium, are closed. In a local CMS: the preview panel, the shared preview link at 375 px, and the link refused after signing out.

**Left.**
- Major versions, each a change of its own: `next` 16, `@vercel/blob` 3, `i18next` 27, `satori` 0.67.
- `claude.yml` hasn't run for real: nobody has written `@claude`, and the Anthropic account has no credit.
- The audit's content-migration findings.

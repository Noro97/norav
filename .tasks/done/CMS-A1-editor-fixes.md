# CMS A1: the editor's broken paths

**Status:** 2026-12-14. One PR, no migration, no production step.

**Changed.**
- Drafts are held per section and per language. Save sends every language marked dirty, the source first, in one request. The same holds for collection rows. Adding, removing, moving or reordering a section merges the reloaded page into the held drafts and keeps the selection and focus. "Add section" puts the section where its dialog says, on an empty page too.
- Saves of sections, rows, posts and settings check their version in the `update … where version = $n` itself, inside one `withTransaction` with their translations. A 409 shows "Reload this section", then the person's text beside the saved version with "Use mine", per language. Closing the panel asks while any language still holds text to bring back. Settings use `updated_at::text` as their version, so they need no migration. A section can move to another page with its unsaved text, behind a confirm, with Undo in a toast.
- Number fields take `-`, `1.` and empty while typing and commit on blur. A select or page field with a value that is no longer an option shows blank and says so.
- A 401 opens "Sign in again" over the editor. Drafts stay, and the request is sent again after sign-in. The post list, sign-out, the page list and the publish plan say when they fail. `app/error.tsx`, `not-found.tsx` and `loading.tsx` are in the admin's design, and an unknown hash route shows "Not found".
- `useConfirm` replaces `window.confirm` in Track A's files. Dialogs with typed text ask before Escape or an outside click closes them.
- Locale tabs are a tablist with arrow keys and a tabpanel. The selected tab's marks are drawn in its ink, since amber is lost on its light ground. Also: a skip link, `aria-describedby` on media fields, stable repeater keys, `type="email"` at sign-in.
- Preview links use `site-origin.ts`. Dead exports are gone, and the README, DEPLOY and `db/README.md` passages that were out of date are fixed.
- After review: the routes check the anchor a section will have, on the page it will be on, and answer 409 instead of 500. Adds and moves hold the page row, and new rows take a lock on their collection, so two saves at once queue. A raced unique index becomes a 409. Deletes are one statement. A second 409 keeps the text not yet brought back, a 401 that arrives after a sign-in is sent again without asking, and requests waiting on a sign-in fail instead of hanging if the shell goes. Fields lock while a save or reload runs, an empty link or list no longer counts as a conflict, and focus stays in the conflict panel.
- Vitest runs `.test.tsx` under jsdom, set per file. There are component tests for the fields, the editor's dirty state, drafts surviving a move, conflicts, `RepeaterField` and `useConfirm`, and route tests on PGlite for pages, blocks, entries, posts, settings, the sign-in throttle and the same-origin gate.

**Checked.**
- `npm --prefix cms run typecheck`, `npm --prefix cms test` (47 files, 334 tests), `next lint`, `npm --prefix cms run build`, `npm --prefix db test`. The site is untouched.
- Security, TypeScript and React reviews. Their findings are fixed, except those under Left. The screenshots were taken before those fixes, which have tests.
- `dev:local` on its own embedded database, at 1440 and 375 px, signed in as a local test account. The shots are in the shared notes folder under `a1-screenshots`: both languages unsaved, a 409 and the text beside the saved one, a confirm, "Sign in again" and the retried save, and "Not found". The console held only the 401s, 404s and 409s caused on purpose.
- Found in the browser: closing the conflict panel in one language dropped the text held for the other, and the selected tab's unsaved mark couldn't be seen. Both are fixed, and there's a test for the first.

**Left.**
- A translation saves every localized field, including those still equal to the English text. `main` did the same before this stage, and changing it touches B1's translation warnings, so it needs a decision across both tracks.
- Small accessibility items from the React review: the post status radios, `alertdialog` for destructive confirms, and Back cancelled at the leave prompt adding a history entry.
- `MediaDetails` still uses `window.confirm`: it's Track B's, and `useConfirm` is now on `main` for B2.
- The fresh embedded database has no root page, so `#/pages/home` says "no page at this address" there. Production has one.

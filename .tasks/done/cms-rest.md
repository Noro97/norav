# The rest of the CMS's findings from the audit

**Status:** 2026-12-23, code only: no migration, nothing to publish.

**Changed.**
- **A moved address:** a renamed page or post leaves a redirect from the address it had on the site, and menus, `work_index` cards, redirects and canonicals follow it. A post's address has its own field, saved on leaving it or Enter, put back by Escape. Until a move is published, a live redirect to the old address keeps leading there.
- **Copying a version into the drafts** brings its redirects, names the ones it removes, leaves out a second copy of a section a page can hold once, and marks a translation ready only when it is.
- **`content:pull` and the drafts export** carry the settings' translations, the reviews and the redirects. Accounts, sessions, codes and preview tokens stay behind.
- **An expired session** asks for a sign-in and sends the request again, uploads and publishing included. Reads nobody asked for, as on coming back to the tab, stay quiet and are made again after the sign-in.
- **A list that didn't load** says so, with Try again, instead of looking empty. The file drawer asks before it drops unsaved words.
- **Forms offer only what the site draws.** The retired fields stay in the schema and the data (`unedited`), so saved rows stay valid.
- **`seed` and `import` can't reach Postgres.** The `:production` scripts and `link-block-images.mts` are gone. A new database is filled from a backup (`cms/DEPLOY.md`).
- **Files used from the Trash** count as used. A save that changes nothing keeps no revision.
- **Due posts** go out together, or one by one if one of them can't, and the report names the reason. `release.mts` publishes only the drafts it showed.

**Checked.** Each fix has a test that fails on the old behaviour. The CMS's, site's and schema's checks. Three reviews: their three findings (that redirect, the quiet reads, a drawer left open by Back) are fixed. In a local CMS at 1440 and 375 px: a post's address, the file drawer, a failed Trash, the trimmed forms, redirects and history.

**Left.**
- A restore stays on record until the next publish of the whole site, on purpose.
- The audit's infrastructure and content-migration findings.

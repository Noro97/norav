# CMS B1: publishing safety

**Status:** 2026-12-14. #218 (`withTransaction`) merged first; this PR carries the rest.

**Changed.**
- Publish and restore build, check, insert and stamp a version inside one transaction under `pg_advisory_xact_lock`, so two at once give one version and one "unchanged". `POST /api/admin/publish` answers 400 to malformed JSON, a wrong shape or an unknown key.
- The publish dialog lists where Russian is behind English, per page: marked stale, text fields left empty, or English moved since the live version. It never blocks, and "Open" goes to the page or collection. A budget meter shows raw and gzip per language against `CONTENT_BUDGET`, now in `packages/content-schema/src/content-budget.ts`, which `size:check` reads too: it warns at 90 %, and the server holds a publish past 100 %. A failed save-as-published from a post shows in the dialog.
- The site's build writes `dist/content-version.json`, and the dev server serves it. `GET /api/admin/live-status` reads it from the live site, and the navigation and the phone header say: live, building (hook fired under 10 min ago), behind or hook failed, no deploy hook, or can't read. Migration 0056 keeps each publication's hook result, shown in History.
- A failed audit write leaves an `audit.failed` row and a failed file purge a `media.purge.failed` row, for B5 to count. Neither fails the write.

**Checked.**
- CMS typecheck, tests and build.
- `npm --prefix db test`.
- The site's tsc, lint, tests, build, `size:check` and `chunks:check`.
- `dev:local` at 1440 and 375 px, in the shared notes folder under `cms-b1-screens`:
  - warnings and budget;
  - near the limit;
  - over it (real, from a long local post);
  - a real save-as-published failure (a version conflict);
  - History's hook badges;
  - every live-status state. Live, building, behind, hook failed and no hook were answered in the browser. "Can't read" is real, since norav.dev has no file yet.
- After a reload the console held only Next's DevTools note.
- Found while doing so: the warning counted a select's value (`highlight`) as untranslated text, and now counts only text fields.
- Security review: nothing above low; stored error text is capped at 300 characters.
- Code review: two fixes in the status store. A read asked for during another one runs again, and a failed read keeps the last answer and the building poll.

**Production.** By the runbook:
- backup `~/Desktop/norav-content-2026-12-14-b1.dump`;
- rehearsal on a restored copy: 0056 applied, dry run 0 changes, same checksum as v47;
- 0056 on production before the merge, since History reads the new column.

**Left.**
- Warnings open the page, not the section: a section link needs A1's routes.
- A1's in-app confirm isn't on `main` yet. The dialog, History and the restore dialog keep their own buttons until it lands.
- The meter measures the payload's JSON. The site's chunk is within 0.1 % of it raw and about 1.5 % larger gzipped.
- The building and behind ages use the CMS server's clock.
- Delete the backup once production is checked.

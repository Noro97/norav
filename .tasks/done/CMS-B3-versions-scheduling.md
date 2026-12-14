# CMS B3: versions, partial publishing and scheduling

**Status:** 2026-12-14.

**Changed.**
- History compares any two versions, or a version and the drafts, field by field under each page and section, with before and after. "Open" reads an old version page by page, in either language.
- "Copy into drafts" takes a section, a page or the whole site from any version back into the working tables by block, entry and post id. The dialog lists what changes first. It skips a block type that no longer exists and says so. A row deleted for good since comes back as the version had it, and the report says that too. Live doesn't change until the next publish.
- "Discard drafts" for a page or a section is the same copy from the live version, from the editor's new Page menu.
- Revisions are kept for page settings and SEO, a section's settings, visibility and anchor, posts (settings, and text per language), collection rows (shared fields, and text per language) and settings. One drawer lists them, shows the diff against the form and puts one back in the form; it's mounted in the section editor, page settings, posts, collections, Profile and Theme. Migration 0058 lets a revision be about a `post`.
- "Publish /x alone" builds on the live payload with that page's drafts swapped in, validates as a full publish does, records the pages it took (`publications.scope`) and shows which other pages still have changes. History badges such a version "only /about". A draft page published alone is taken off. "Unpublish" makes the page a draft and publishes that in one step, or only makes it a draft.
- Scheduling: the whole site or chosen pages at a date and time, in `publish_schedules` (0058). The header shows the next one; the sidebar and History move or cancel it, and History lists recent outcomes. Creating, moving and cancelling one are audited. `POST /api/cron/publish` checks `CRON_SECRET` in constant time and refuses a secret shorter than 32 characters. It claims one due schedule at a time within 40 of its 60 seconds, so a run cut short leaves the rest pending, and runs each through the same publish. It also publishes a post whose date has come since the last whole-site publish. The Vercel team is on Hobby, which allows a daily cron, so `.github/workflows/publish-schedule.yml` calls the route every 15 minutes. Without the secret the screens say scheduling is off and why, and the workflow skips.
- The preview carries draft pages, hidden sections and unpublished or scheduled posts, flagged in the snapshot. The site's badge names them and outlines hidden sections. The badge and its refusal moved into a lazy chunk that renders nothing if it fails to load. That frees about 500 bytes of gzip in the entry: 699 are left on a Mac build with the CMS address, against 194 after A2.
- History downloads any version's JSON, and "Download the drafts" exports pages, sections, rows, posts, settings and the library's metadata.
- After the security and React reviews:
  - Publishing one page checks the version the person looked at under the publications lock.
  - Copy into drafts runs under that lock, so a publish can't cut a version from half-copied drafts.
  - The workflow's public log shows only the status.
  - The Page menu waits for a save before Publish, Unpublish and Discard, and gives focus back to its button.
  - The schedule list shows a failed read, and a change that lands during a read is read again.
  - The schedule badge keeps time, and the time field steps on quarter-hours.

**Checked.**
- CMS typecheck, lint, tests (56 files, 430) and build; `npm --prefix db test` (382).
- The site's tsc, lint, tests (1486), build (with `VITE_CMS_URL`), `size:check` and `chunks:check`. `share-crop` timed out once under an earlier full run's load and passes alone.
- New tests:
  - Copy into drafts (7).
  - Partial publish (5): one page goes live while the others keep their drafts; a broken page is refused as a full publish refuses it, and nothing is recorded; a broken draft elsewhere doesn't stop it; a draft page is taken off; a stale view writes nothing.
  - The cron route (5): off without a secret or with a short one; wrong, missing and padded secrets refused; a schedule runs once its time comes, on a faked clock; a failed one is kept with its message; a post goes out on its date.
- `dev:local` at 1440 and 375 px, in the shared notes folder under `b3-screenshots`: the Page menu, publish one page, History with the compare bar and scope badges, compare, a version opened, copy a section into the drafts, the history drawer and "Put in the form", and the site's preview badge in English and Russian with a hidden section outlined. Empty consoles.
- Found while doing so: the Page menu opened off the left edge on a phone, the preview badge squeezed to half the screen on a phone, and the page publish dialog listed other pages' translation warnings.

**Production.** Ran through the runbook after messaging A3:
- Backup to `~/Desktop/norav-content-2026-12-14-b3.dump`.
- A rehearsal on a restored copy: 0058 applied, then a dry run of 0 changes with the live checksum `317a013f…`.
- 0058 applied to production. Health shows 58 migrations and published version 47.
- The production dry run matched the rehearsal. Nothing was released, since nothing in the content changed.

**Left.**
- The owner adds `CRON_SECRET` (32+ characters) to the CMS's Vercel environment and to the repository's Actions secrets. Until then the screens say scheduling is off, and the workflow skips green.
- GitHub turns off a scheduled workflow after 60 days without a commit, so a quiet repository stops scheduling.
- The scheduling screens with scheduling on weren't shot: that needs a `CRON_SECRET` in the dev process.
- Copy re-creates a row deleted for good, by its id, and says so in the report. A3 asked for such a row to be skipped. Either works, and the choice is open in the shared notes.
- Still open from the reviews, all minor:
  - Each page's revision is written outside the update's transaction.
  - Enter doesn't submit the schedule dialog.
  - Cancelling a copy opened from "Open" returns focus to the language picker.
- A3 merges after this. PageVersionMenu takes `unsaved` from PageEditor's `hasUnsaved`, which autosave should keep meaning "not yet saved".

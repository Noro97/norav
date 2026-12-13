# CMS redesign: the admin in comp B

**Status:** done, 2026-12-14. No migration and no publish
**Origin:** the owner's call to stay with comp B, make it bolder, and run the CMS redesign beside the site's blocks (simplified process, 2026-12-14)
**Branch:** `claude/cms-redesign-a03009`, from `main` at c47189d (#213)

## What changed

- **One design system.** The admin reads `@norav/design-tokens` through Tailwind 4, as the site does, and self-hosts Sofia Sans Extra Condensed, Sofia Sans and JetBrains Mono from fontsource. Coral is only for actions, links and focus; green only for a live or published state. The stylesheet is `cms/src/app/globals.css` (the page) with `styles/controls.css`, `styles/surfaces.css` and `styles/frame.css`.
- **A new frame.** A left column with Pages, Posts, the collections, Media, Profile, Theme and History, and the site's state at its foot (live version, unpublished changes, Publish). Below 900 px it becomes a bar and a sheet, and Pages and Posts become list, then editor. The view is in the address (`#/pages/<slug>`, `#/media`, …), and leaving unsaved edits asks first.
- **Publish shows what changes.** A read-only `GET /api/admin/publish` returns `planPublish()`, and the dialog lists each change before the button. POST, the schema and the publish logic are untouched.
- **The editor.** Each screen opens with its subject named in the display face. Block forms are grouped into panels by where a field is kept; repeaters open in place, one row at a time; save state is always on the bar, and Cmd/Ctrl+S saves. Pages keep their sections in a tree beside the form, with move, move-to-page, add (a searchable picker) and earlier versions.
- **Media** is a library: filter by kind or unused, search, drop to upload, and a drawer per file with its reference, where it's used, replace and delete.
- **Posts, Profile, Theme, History and the collections** are rebuilt on the same parts. The post body editor writes in the admin's faces, and no longer reports its own start-up as an unsaved edit.
- **Deleted:** the 19 old components in `cms/src/components/*.tsx` and the old stylesheet.

## Checks

- `npm --prefix cms run typecheck`, `npm --prefix cms test` (29 files, 210 tests, 4 new test files) and `npm --prefix cms run build` pass.
- Screenshots of every screen at 1440 × 900 and 390 × 844 from `dev:local` on the embedded database, with a sideways-scroll check on each; two overflows found on the phone (a repeater label, the media filter) and fixed.

## Follow-ups

- `npm run import:media` fails with `ReferenceError: usingPostgres is not defined` (`cms/scripts/import-media.mts:74`). It was broken before this branch.

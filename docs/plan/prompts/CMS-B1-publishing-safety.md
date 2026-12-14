# CMS B1: publishing you can trust

Track B, stage 1 of 5. Read `docs/plan/cms-roadmap.md` first. Its "Ownership" and "Rules for both tracks" sections apply to this stage. A1 runs at the same time in Track A.

## Goal

A publish is atomic and can't race another one. Its dialog says everything that matters before you press the button. After you press it, the CMS shows whether the live site has caught up.

## Scope

**Atomic publishing** (`lib/db.ts`, `publish-run.ts`, `publish-restore.ts`)
- [ ] Add `withTransaction(fn)` to `lib/db.ts`, for both `pg` and the embedded PGlite. Merge it early: A1 needs it. Say so in your PR and message Track A when it lands.
- [ ] Publish and restore each take a lock, `pg_advisory_xact_lock`, and run the checksum check, the insert and the version stamp in one transaction. Two publishes at once give one version and one "unchanged".
- [ ] `POST /api/admin/publish` returns 400 on a malformed body.

**The publish dialog** (`PublishDialog.tsx`)
- [ ] When the "save as published" step fails, the dialog itself says so. Today the error sits behind the dialog.
- [ ] Translation warnings come from `translation-drift.ts` and the stale and untranslated flags. They are listed per page with a link to the section, and they don't block the publish.
- [ ] A content budget meter shows the next snapshot's raw and gzip size per locale against the limits in `scripts/check-bundle-size.mjs`. Move those numbers to one shared place in `packages/content-schema`, with an additive file, so the site check and the CMS read the same values. It warns at 90% and blocks over 100%, the way the site's build would fail.
- [ ] Use A1's in-app confirm in the dialog, the history screen and the restore dialog once it is on `main`.

**Live status**
- [ ] The site's build writes a small file with the version and checksum it baked, for example `dist/content-version.json`. A server route in the CMS, `GET /api/admin/live-status`, fetches it from the live site. The header shows one of four states:
  - Live v47.
  - Published v48, site building, after a deploy hook fired less than about 10 minutes ago.
  - Site still on v47, 15 minutes after v48: check the deploy.
  - Deploy hook not configured, with what to do.

  Don't add a Vercel token: the owner keeps accounts.
- [ ] The deploy hook's result (`triggered`, `failed` or `not_configured`) is kept with the publication and shown in history.

**Failures that are quiet today**
- [ ] A failed audit write and a failed media purge are recorded where B5's dashboard can count them, for example as an audit row of their own or a small table. They are no longer only a console line. Writes still don't fail because of them.

**Tests**
- [ ] `publish-run`:
  - the lock, by running two publishes concurrently on PGlite;
  - "unchanged";
  - `restore_live`;
  - each deploy hook outcome, with `fetch` mocked.
- [ ] `media-retention`, `audit` and the live-status route, with `fetch` mocked.

## Not yours

The editor, forms and page routes belong to A1.

## Done when

- Every box is ticked.
- The checks in the roadmap pass.
- The site's checks pass, since you touch `scripts/` and `packages/`.
- There are screenshots of the publish dialog (warnings, budget, a failure) and of the live status in each state, from `dev:local`.
- The PR is open with `merge-when-green` and Auto-fix on.
- When it merges, start B2.

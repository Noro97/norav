# CMS A1: the editor's broken paths

Track A, stage 1 of 6. Read `docs/plan/cms-roadmap.md` first. Its "Ownership" and "Rules for both tracks" sections apply to this stage. B1 runs at the same time in Track B.

## Goal

Every editor path does what it says. Nothing is lost silently, and every failure says what happened and what to do next. The CMS can test its components.

## Scope

**Saving**
- [ ] Track dirty state per section and per locale. Save sends every dirty locale of a section, not only the one on screen. Do the same in `CollectionScreen` and `entry-drafts.ts`.
- [ ] Adding, removing, moving or reordering a section no longer drops unsaved drafts. Merge the reloaded page into the drafts you hold, and keep the selection and the focus. Today `structural()` reruns `load()`, at `PageEditor.tsx:106`.
- [ ] "Add section" places the new section where its dialog says it will, including on an empty page. Today `AddSectionDialog.tsx:43` disagrees with `blocks/route.ts:64`.
- [ ] Version conflicts:
  - A 409 shows a "Reload this section" control. The user's unsaved text stays visible next to the server's, so they can copy it across.
  - In the routes you own (`blocks`, `entries`, `posts`, `settings`), the version check is atomic: `update … where version = $n returning`.
  - A PATCH that writes several rows runs in one transaction, through `withTransaction` in `lib/db.ts`. That helper is B1's. If it isn't on `main` yet, message Track B.
  - Settings get a version check too.

**Fields** (`BlockForm.tsx`)
- [ ] The number field accepts `-`, `1.`, decimals and an empty value while typing. It commits on blur and never stores `NaN`. An empty optional field stores no value, not `0`.
- [ ] A select or page field shows a blank, and the stale value marked as missing, when the stored value isn't one of the options.

**Failures**
- [ ] The post list's fetch, sign-out, `reloadPages` and `refreshPlan` show their failure instead of an empty or stale screen. The publish dialog's own failures are B1's.
- [ ] A 401 after start opens a sign-in dialog over the editor. Unsaved drafts stay, and the request retries after sign-in. Sessions never type the password: test this with a local account.
- [ ] Add `app/error.tsx`, `app/not-found.tsx` and `app/loading.tsx` in the admin's design. An unknown screen in the hash route shows "not found", not Pages.

**Destructive actions**
- [ ] Add an in-app confirm dialog, `useConfirm` in `components/ui`, and replace every `window.confirm` in the files you own. Track B replaces the ones in media and history with it.
- [ ] A dialog with typed content asks before closing on Escape or a click outside it. This covers page settings, new page and the publish note.
- [ ] Moving a section to another page asks first and offers Undo in a toast.

**Accessibility**
- [ ] `LocaleSwitch`: arrow keys, `aria-controls` and a tabpanel.
- [ ] `MediaField`'s help and error text are linked with `aria-describedby`.
- [ ] A skip link to `#main`.
- [ ] Stable keys in `RepeaterField`.
- [ ] `type="email"` on the login field.
- [ ] Focus goes back where it was after a dialog closes or a reload.

**Odds and ends**
- [ ] Non-production preview links use `site-origin.ts`, not a hard-coded `localhost:5173`.
- [ ] Delete the dead exports: `HomeIcon`, `GlobeIcon`, `CheckIcon` and `MoveIcon` in `ui/icons.tsx`, `isPublished` in `media-retention.ts`, and the export of `problemPath`.
- [ ] Fix the stale docs:
  - `cms/README.md`: media usage tracking exists, and the settings keys are `theme` and `profile`.
  - `cms/DEPLOY.md`: revision restore is built.
  - `db/README.md`: the embedded database applies files with `db.exec`.

**Tests**
- [ ] Vitest runs `.test.tsx` files with jsdom, set per file. `@testing-library/react` and `jsdom` go in `cms/`'s dev dependencies, at the versions the site uses.
- [ ] Component tests for:
  - the number and select fields;
  - per-locale dirty and Save;
  - drafts kept through a structural action;
  - `RepeaterField`;
  - `useConfirm`.
- [ ] Route tests on PGlite, in the style of `publish-plan.test.ts`:
  - pages: create, rename with the menu repointed, and the delete guards;
  - blocks: POST, DELETE, reorder, and move to page;
  - entries, posts and settings;
  - auth: login throttle and the same-origin gate.

## Not yours

`PublishDialog`, history, media, auth internals and the publish libs belong to B1. A2 does the new field kinds. A3 does autosave and drag and drop. Don't start them here.

## Done when

- Every box is ticked.
- The checks in the roadmap pass.
- There are screenshots of the editor at 1440 and 375 px, including the sign-in dialog, a 409 and a confirm.
- The PR is open with `merge-when-green` and Auto-fix on.
- When it merges, start A2.

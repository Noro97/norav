# CMS roadmap: Milestone 5

**Done, 2026-12-18.** All eleven stages are built. The close-out is in `.tasks/STATE.md`.

The owner liked the CMS admin's new design (PR #214, 2026-12-14), and asked for a plan covering three things: every improvement, every piece of unfinished logic, and what the best CMSes have. They asked that all of it be added. This file is that plan. The stage prompts are in `prompts/CMS-*.md`.

## The owner's calls, 2026-12-14

- **Two parallel tracks.** The stages run as two tracks, each with its own files (see "Ownership"). This changes D24.
- **No AI assist.** There is no one-click translation, alt-text writing or SEO copy from a model. It is in the non-goals.
- **The owner is the only user.** Build two-factor sign-in, a session list and a password change. Build no invitations and no roles. It is in the non-goals.
- **No visitor analytics.** It stays a non-goal. The dashboard shows content and publishing, not visits.

## Where the CMS stands

These findings come from two audits of the code at `4d2ade2`, 2026-12-14.

**What works:**
- Pages, sections and per-locale fields, built from the block registry.
- Posts edited in TinyMCE.
- Three collections: navigation, experience and lab.
- A media library with usage tracking and replace-in-place.
- Theme and profile.
- Whole-site publications, each validated against the registry, deduplicated by checksum and restorable.
- A 30-minute draft preview.
- Optimistic version checks.
- A login throttle.

**What is broken or misleading** (stages A1 and B1 fix these):
- Unsaved edits in the other locale are lost on Save. The editor saves only the locale on screen, then clears the dirty flag.
- Adding, removing, moving or reordering a section reloads the page and drops every unsaved draft on it.
- "Add section" on an empty page says the section goes at the top, but the API appends it.
- The number field cannot take a decimal, a negative or an empty value. An empty field becomes `0`, and other text becomes `NaN`.
- A select or page field shows its first option when the stored value is missing.
- Several failures say nothing:
  - the post list's fetch;
  - the save before a publish;
  - sign-out;
  - the page-list reload;
  - the publish plan refresh;
  - an audit write;
  - a media purge.
- A version conflict says "reload", but offers no control to do it. The check is read-then-write and isn't atomic. A PATCH that writes several rows has no transaction.
- An expired session shows only "Save failed".
- There is no `error.tsx`, `not-found.tsx` or `loading.tsx`. An unknown screen silently shows Pages.
- Every confirmation is a native `window.confirm`. Closing a dialog discards what was typed in it. Moving a section to another page needs no confirmation and can't be undone.
- Two publishes at once can both pass the "unchanged" check. A publication is an insert and then an update, not one transaction.
- Non-production preview links are hard-coded to `localhost:5173`.

**Built halfway:**
- Media alt text is stored per locale, but it is set to the file name at upload, and nothing can edit it.
- Revisions are written for collection rows and settings, but nothing reads them. Posts keep no revisions.
- `anchorId` has an API but no field.
- Soft-deleted sections, rows and posts can't be restored.
- `translation-drift.ts` reaches only the release script.
- The post date says "scheduled", but nothing publishes the post at that time.
- Usage tracking misses share images and settings.
- `admin_users.totp_secret`, `media.blurhash` and `media.variants` are unused.
- Posts and the profile are English only.

**Missing compared with the best CMSes:** see the next section.

**Tests:**
- Covered: publish, restore, block revisions, the share image, media upload, figure sizes, the profile and the public content route.
- Not tested: auth, every other route, `publish-run`, `media-retention`, `audit`, and every React component.
- `.tsx` tests can't run in the CMS at all, because its Vitest config includes only `.test.ts`.

## Compared with the best CMSes

The comparison is against Sanity, Storyblok, Contentful, Payload, Strapi, Directus, WordPress (Gutenberg) and Webflow.

| Capability | Where it's best | Here now | Stage |
| --- | --- | --- | --- |
| Visual editing: live preview beside the form, updated as you type, click a section in the preview to edit it, device widths | Storyblok, Sanity Presentation, Webflow | Preview in a new tab, whole site, 30 min | A4 |
| Autosave, local recovery, save all | Sanity, Notion-style editors, Payload | Manual save per section | A3 |
| Drag-and-drop ordering of sections, list items and rows | All | Arrow buttons | A3 |
| Duplicate a section, row or page; page templates | Storyblok, WordPress, Webflow | None | A3, A6 |
| Command palette (⌘K), content search across everything, shortcuts | Sanity, Payload, Contentful | Search in "Add section" and media only | A3 |
| Trash with restore, undo after remove | WordPress, Directus | Soft delete with no way back | A3, A6, B2 |
| Rich field kinds: inline rich text with links, link, date, colour, slug, tags, references, gallery, conditional fields, required and length rules with counters | Sanity, Payload, Contentful | Text, textarea, number, boolean, select, page, media, group, repeater | A2 |
| Page building from CMS-composable sections (nested blocks) | Storyblok nestable blocks, Gutenberg, Payload blocks | One fixed component per block | A2 (Composer block) |
| Translation workflow: side-by-side editing, status per field, mark as reviewed, copy from source, drift warnings | Contentful, Storyblok, Crowdin plugins | Stale dots; drift only in a script | A5, B1 |
| Media: alt and caption per locale, focal point, tags, search, bulk actions, usage everywhere, source and licence | Sanity hotspot, Directus, WordPress | Upload, usage, replace | B2 |
| SEO: search and social previews, canonical, noindex, sitemap control, redirects manager, navigation editor | Yoast, Payload SEO and redirects plugins, Webflow | Title, description and share image per locale | A6 |
| Versions: compare any two, browse an old one, revert drafts, discard drafts, per-page publish, unpublish | Contentful, Sanity, Storyblok | Whole-site publish and restore | B3 |
| Scheduled publishing | Contentful, Storyblok, WordPress | A post date that only gates the next manual publish | B3 |
| Revision history for everything | Sanity, Payload | Section text only | B3 |
| Two-factor sign-in, sessions, password change, audit trail | Payload, Directus, Strapi | Password and throttle; audit written, never shown | B4 |
| Dashboard: what changed, what's live, what needs fixing | WordPress, Payload, Storyblok | Pages screen | B5 |
| Content health: missing alt, translations, SEO, broken links, budget | Yoast, Sanity plugins | None | B5 |
| Deploy status in the CMS | Netlify CMS, Payload with hooks | One line after publish | B1 |

## Not planned, and why

- **AI assist.** The owner said no on 2026-12-14.
- **Visitor analytics.** It is a non-goal, and the owner confirmed that on 2026-12-14.
- **Several users, roles and invitations.** The owner is the only user (2026-12-14). `admin_users.role` stays as it is.
- **Real-time collaboration, presence and comments.** They need more than one editor.
- **A schema builder in the admin.** Every block needs a site component written in code. The Composer block (A2) gives layout freedom instead.
- **A GraphQL or headless read API beyond the snapshot.** The site is the only reader.
- **Passkeys.** WebAuthn needs a library. TOTP covers two-factor sign-in without one.
- **Password reset by email.** It needs a mail account. The CLI reset stays.

## Tracks and stages

Each stage is one session, one branch and one PR. A stage starts the next one in its own track when its PR merges.

**Track A, the editor:**

| Stage | Prompt | Delivers |
| --- | --- | --- |
| A1 | `prompts/CMS-A1-editor-fixes.md` | Every broken editor path fixed, in-app confirm and sign-in dialogs, accessibility gaps, stale docs, and `.tsx` component tests with route tests |
| A2 | `prompts/CMS-A2-field-kinds.md` | New field kinds and rules, and the Composer block for building sections in the CMS |
| A3 | `prompts/CMS-A3-editing-flow.md` | Autosave and recovery, drag and drop, duplicate, copy from the source locale, ⌘K palette and search, trash and undo |
| A4 | `prompts/CMS-A4-live-preview.md` | Live preview beside the editor, click-to-edit, device widths, preview for posts and rows |
| A5 | `prompts/CMS-A5-translations.md` | Translations screen, side-by-side editing, review status, posts and profile in Russian |
| A6 | `prompts/CMS-A6-seo-structure.md` | SEO previews and controls, redirects manager, navigation editing, page duplicate, templates and trash |

**Track B, the library, publishing and admin:**

| Stage | Prompt | Delivers |
| --- | --- | --- |
| B1 | `prompts/CMS-B1-publishing-safety.md` | Atomic publish with a lock, a transaction helper, live-site status, a publish dialog that warns about drift and budget, and tests for the publish path |
| B2 | `prompts/CMS-B2-media.md` | Alt text, caption and source editable per locale; focal point, tags, search, bulk actions, trash, and usage everywhere |
| B3 | `prompts/CMS-B3-versions-scheduling.md` | Compare versions, browse and revert, discard drafts, per-page publish, unpublish, scheduled publishing, revisions for everything, export |
| B4 | `prompts/CMS-B4-security-audit.md` | Two-factor sign-in, sessions, password change, write rate limits, audit log screen |
| B5 | `prompts/CMS-B5-dashboard-health.md` | The dashboard as the first screen, content health checks, budget meter |

A6 and B5 are each the last stage of their track. Whichever finishes second closes Milestone 5: it writes the close-out in `.tasks/STATE.md` and reports to the owner what the CMS can now do.

## Ownership

The two tracks run at the same time, so each owns its files. A file another track owns gets only small additive edits. Before opening the PR, merge `origin/main` and keep the other track's work.

- **Track A owns:**
  - `cms/src/components/{pages,form,posts,ui}`;
  - `cms/src/components/shell/{AdminShell.tsx,admin-context.ts}`;
  - `cms/src/components/site/{CollectionScreen,ProfileScreen,ThemeScreen}.tsx` and `entry-drafts.ts`;
  - `cms/src/app/page.tsx` and the app's `error`, `not-found` and `loading` files;
  - `cms/src/lib/{admin-route,page-drafts,preview,post-html,sanitize-post}.ts`;
  - the routes `cms/src/app/api/admin/{pages,blocks,entries,posts,schema,preview,settings}`;
  - `packages/content-schema`;
  - the site's preview bridge, renderers, SEO and redirects in `src/` and `scripts/`.
- **Track B owns:**
  - `cms/src/components/media`;
  - `cms/src/components/shell/PublishDialog.tsx`;
  - `cms/src/components/site/{HistoryScreen,RestoreDialog}.tsx`;
  - new screens under `cms/src/components/admin/`;
  - `cms/src/lib/{db,publish,publish-plan,publish-run,publish-restore,publish-diff,publish-client,media-*,storage,upload-media,audit,auth,session,password,content-references,figure-sizes}.ts`;
  - the routes `cms/src/app/api/admin/{publish,publications,media}` and new admin routes of its own;
  - `cms/src/app/api/auth`, `cms/src/app/login` and `cms/src/app/api/public`.
- **Shared, additive only:**
  - the nav in `AdminShell.tsx`, the screen switch in `app/page.tsx` and `admin-route.ts`: Track B adds its own screens there;
  - `ui/icons.tsx` and `app/styles`;
  - `db/migrations` and `db/tests/schema.test.mjs`.
- **Cross-track helpers:**
  - `withTransaction` in `lib/db.ts` is B1's.
  - `useConfirm` and the sign-in dialog in `components/ui` are A1's.
  - A stage that needs the other track's helper before it lands messages that track and merges `main` once it does.

## Rules for both tracks

These rules come on top of `CLAUDE.md` and the session rules in `README.md`.

- **Checks.**
  - CMS: `npm --prefix cms run typecheck`, `npm --prefix cms test` and `npm --prefix cms run build`.
  - Site, when a stage touches `src/`, `scripts/` or `packages/`: the site's checks in `CLAUDE.md`.
  - `npm --prefix db test` for a migration.
  - Screenshots of every changed screen at 1440 and 375 px, from `npm --prefix cms run dev:local` with its embedded database. Never screenshot or record the production admin.
  - One short note in `.tasks/done/`.
- **Only `dev:local`.** Plain `npm --prefix cms run dev` can rebuild production when Publish is pressed.
- **Migrations.**
  - Append-only.
  - Before the PR, renumber yours to after the highest on `origin/main`. The other track may have taken your number. `migrate.mjs` applies files by name, but the rule is still to number after the highest.
  - Add a test block in `db/tests/schema.test.mjs`.
- **Production, one session at a time.**
  - Before running `docs/plan/runbook-publish.md`, find the other track's current session with `list_sessions {"linked": true}` and message it.
  - If it is in the middle of a runbook, wait for it to say it's done.
  - A CMS change with no migration needs no runbook. Merging deploys `norav-cms`.
- **Every change renders what is published now.** The site and the CMS keep working with version 47's content and with every older restorable version. A new field is optional with a default.
- **Blocks are kept.** A block that has to go is soft-deleted and published first, and its code goes after.
- **No new runtime dependency.** Test-only dev dependencies in `cms/` are fine where the site already uses the same package (`jsdom`, `@testing-library/react`).
- **Copy.** Admin labels and help text are the session's to write, in English. New visible text on the site still needs the owner's yes (G3).
- **Owner steps** are listed in each prompt, and the session asks for them only at that point:
  - B3 needs `CRON_SECRET` and the deploy hook in the CMS's environment.
  - B4's two-factor enrolment is the owner's own action in the admin.
  - Sessions never enter passwords or codes.
  - They test with a local account in the embedded database.
- **Next stage.**
  - When your PR is merged, and any production step is done, check `get_usage`.
  - Under 85% of the weekly limit, start the next stage in your track with `start_session`: `initiation: "user_asked"`, `context: "fresh"`, its own worktree, and the one line `Read docs/plan/prompts/CMS-<next>.md and follow it.`
  - On a turn an automated event began, the start is refused, so leave a card.
  - If what you found changes the next prompt, edit it in your PR.

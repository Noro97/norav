# CMS A6: SEO and the site's structure

Track A, stage 6 of 6. Read `docs/plan/cms-roadmap.md` first. Starts after A5 merges.

## Goal

Everything about how a page is found, shared and reached is edited in the CMS:
- search and social previews;
- indexing;
- redirects;
- navigation;
- page duplicates, templates and trash.

## Scope

**Page SEO** (`PageSettingsDialog`)
- [ ] A search result preview: title, URL and description, with pixel-width truncation like a search engine's. Counters against the 70 and 200 character limits.
- [ ] A social card preview with the share image.
- [ ] Both previews show what is used when a field is empty, which is the fallback the site actually applies.
- [ ] Per page:
  - a canonical override, a site path or https;
  - `noindex`;
  - "include in sitemap".
- [ ] The prerender (`scripts/prerender.mjs`) and `generate-sitemap` read the per-page fields. A page without them behaves as today.

**Redirects**
- [ ] A `redirects` table, created by a migration: from, to, permanent or temporary, and a note.
- [ ] A Redirects screen, with these checks:
  - no loops;
  - "from" can't shadow a live page;
  - "to" must resolve.
- [ ] Publish puts redirects in the snapshot.
- [ ] The prerender writes a stub at each "from" path:
  - a canonical link;
  - `<meta http-equiv="refresh">` and a script `location.replace`;
  - `noindex`.
- [ ] The router follows a redirect in the app.
- [ ] `vercel.json`'s existing redirects stay where they are. The screen lists them read-only, so the whole picture is in one place.

**Navigation**
- [ ] The `navigation` collection gains a placement: header, footer or both. The site's header reads it, with today's header as the default when nothing is set.
- [ ] Drag ordering comes from A3.

**Pages**
- [ ] Duplicate a page: all its sections and translations, into a new draft page.
- [ ] New page from a template: blank, case study or landing. Templates are defined in code with placeholder sections and carry no copy.
- [ ] Pages are soft-deleted, through a migration that adds `deleted_at`. They join A3's Trash with restore. Delete for good keeps today's guards.

## Copy

New page content from a template or a duplicate stays a draft until the owner writes it. Redirects and SEO fields add no visible text.

## Done when

- Every box is ticked.
- The CMS, site and schema checks pass.
- There are screenshots at 1440 and 375 px.
- The migration ran on production through the runbook, after messaging Track B.
- The PR is open with `merge-when-green`.
- When it merges, this is Track A's last stage. If Track B is also done, close Milestone 5 as the roadmap says. If not, tell Track B's session that A is done.

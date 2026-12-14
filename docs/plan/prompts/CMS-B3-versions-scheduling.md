# CMS B3: versions, partial publishing and scheduling

Track B, stage 3 of 5. Read `docs/plan/cms-roadmap.md` first. Starts after B2 merges.

## Goal

Every change has a history you can read, compare and undo. You can publish one page instead of the whole site, and set a publish for later.

## Scope

**Versions** (`HistoryScreen`, `RestoreDialog`, publications routes)
- [ ] Compare any two versions, not only a version and live. The diff is field by field, grouped by page and section, with before and after text.
- [ ] "Open this version": browse an old version's pages and sections, read-only.
- [ ] "Copy into drafts", for one section, one page or the whole site:
  - It writes an old version's content back into the working tables by block and entry id.
  - It skips anything whose block type no longer exists, and says so.
  - The live site doesn't change until the next publish.
- [ ] "Discard drafts", for a section or a page: drafts go back to what is live.

**Revisions for everything**
- [ ] Revisions are written for page settings and SEO, block settings and visibility, posts, collection rows and settings.
- [ ] `revisions.entity_type` allows only `block`, `entry`, `page` and `settings` (migration 0006). Widen it with a migration to include `post`.
- [ ] A history drawer works the same way for every one of them: list, diff and restore into the form.

**Partial publishing**
- [ ] "Publish this page":
  - It builds the publication from the live payload, with that page's drafts swapped in.
  - It validates exactly as a full publish does.
  - It records which pages it took.
  - The dialog shows which other pages still have unpublished changes.
- [ ] "Unpublish" a page in one step: it leaves the next publication, and the dialog says so.

**Scheduling**
- [ ] Schedule a publish of the whole site or chosen pages for a date and time. The schedule is stored, through a migration, and shown in the header, with cancel and reschedule.
- [ ] A cron route, `POST /api/cron/publish`, checks `CRON_SECRET` and runs the due schedules through `publishDrafts`. It also publishes when a post's date has arrived.
- [ ] Use Vercel Cron if the CMS project's plan allows a run every 15 minutes. Otherwise use a GitHub Actions schedule that calls the route.

**Owner step:** at this point ask the owner, once, to add `CRON_SECRET` to the CMS's environment, and to the repo's secrets if it's the Actions route. Also ask them to confirm `SITE_DEPLOY_HOOK_URL` is set. Until then, the screen says scheduling is off and why.

**Preview and export**
- [ ] The preview can show draft pages, hidden sections and unpublished posts, flagged as such.
- [ ] Download the live publication's JSON from history, and a full export of drafts.

## Done when

- Every box is ticked.
- The CMS and schema checks pass, with tests for:
  - copy into drafts;
  - partial publish validation;
  - the cron route's secret check and due-schedule run, with the clock faked.
- The migrations ran on production through the runbook, after messaging Track A.
- There are screenshots from `dev:local`.
- The PR is open with `merge-when-green`.
- When it merges, start B4.

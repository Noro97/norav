# CMS B5: the dashboard and content health

Track B, stage 5 of 5. Read `docs/plan/cms-roadmap.md` first. Starts after B4 merges.

## Goal

The admin opens on a dashboard. It shows what has changed, what is live and what needs fixing, each with a link straight to the fix.

## Scope

**Dashboard**: a new first screen under `components/admin/`. Add its nav entry and route as small edits to Track A's shell. Pages moves to second place.
- [ ] Publishing:
  - drafts versus live (how many changes, on which pages);
  - the last publish, with its note;
  - the live site's status, from B1;
  - the next scheduled publish, from B3;
  - Publish and Preview buttons.
- [ ] Recent activity: the last 10 audit entries, linked.
- [ ] Quick actions: new post, new page, upload, open the Translations screen if A5 is merged.

**Content health**, each check listing the items and linking to the field:
- [ ] Images without alt text in a published locale (B2).
- [ ] Missing or stale translations, with counts linked to A5's screen if it is merged.
- [ ] Pages without a search title, description or share image.
- [ ] Broken internal links: any link, page or reference field pointing to a missing page, an anchor that isn't there, or a deleted post or row.
- [ ] Unused media, and media in trash about to be purged.
- [ ] Sections hidden for more than 30 days.
- [ ] The content budget meter from B1, as a trend over the last 10 publications.
- [ ] Quiet failures from B1: audit or purge failures since the last publish.
- [ ] The CMS's own health: migrations applied, storage kind and database reachability, as `/api/health` reports them.

**Performance**
- [ ] One request builds the dashboard, and each check is a bounded query. Measure it on `dev:local` with a production-sized copy if `pull-production` is available. If it isn't, use generated rows. It loads in under a second.

## Done when

- Every box is ticked.
- The CMS checks pass, with tests for each health check on PGlite fixtures.
- There are screenshots at 1440 and 375 px.
- The PR is open with `merge-when-green`.
- When it merges, this is Track B's last stage. If Track A is also done, close Milestone 5 as the roadmap says. If not, tell Track A's session that B is done.

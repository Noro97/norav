-- =============================================================================
-- norav CMS · 0056 · A publication keeps its deploy hook's result
--
-- After each publish the CMS asks the site to rebuild through a deploy hook,
-- so the snapshot baked into the site's first paint catches up. The answer was
-- one line in the publish dialog, then gone. This column keeps it with the
-- publication, so History can show it and the live status can tell a site
-- that is still building from one whose deploy never started.
--
-- 'triggered': the hook accepted the request. 'failed': it answered with an
-- error or didn't answer. 'not_configured': the CMS has no hook to call.
-- Null for every publication before this one, whose answer wasn't kept.
-- =============================================================================

alter table publications
  add column deploy_hook text check (deploy_hook in ('triggered', 'failed', 'not_configured'));

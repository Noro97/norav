-- =============================================================================
-- norav CMS · 0066 · The web3 card is hidden
--
-- Nothing here is live until a release publishes it (version 51).
--
-- 0065 added the Lab's web3 exhibit to the `lab` collection, and version 50
-- published it. Its name says Web3, which "Do not use" in docs/plan/facts.md
-- bans, as 0036 found when it left the exhibit out. The hub decided on
-- 2026-12-15 to hide the row. It stays in the CMS with its copy and poster:
-- showing it again would first take the owner changing that rule (G7).
--
-- Only a visible row changes, so a second run changes nothing. The row's version
-- goes up by one, so an editor holding it from before gets a conflict rather
-- than showing it again by saving.
-- =============================================================================

update entries
   set is_visible = false,
       version = version + 1
 where collection = 'lab'
   and slug = 'web3'
   and deleted_at is null
   and is_visible;

-- =============================================================================
-- norav CMS · 0102 · Six more exhibits leave the Lab
--
-- Nothing here is live until a release publishes it (version 87).
--
-- The owner removed six exhibits for good on 2026-12-26: Slow Query, Lost
-- Edits, Hands-free, Neon Masks, CELLFORGE and Voice to Text. Their code leaves
-- Creative-Lab once no published page frames them.
--
--   1. The page lab/<id> of each goes to the Trash, with its section, as 0086
--      moved the six before them. vercel.json sends its address to /lab/ once
--      the site bakes this version.
--   2. The `lab` row of each goes to the Trash, one version on, so an editor
--      holding it from before gets a conflict rather than saving it back. The
--      home page's belt and /lab both read these rows.
--
-- Each step finds only what it changes, so a second run changes nothing, and a
-- database without these rows or pages is left as it was.
-- =============================================================================

-- 1. ---------------------------------------------------------------------------
update pages
   set deleted_at = now()
 where slug in ('lab/slow-query', 'lab/lost-edits', 'lab/hands-free', 'lab/neon-masks', 'lab/cellforge', 'lab/voice-to-text')
   and deleted_at is null;

-- 2. ---------------------------------------------------------------------------
update entries
   set deleted_at = now(),
       version = version + 1
 where collection = 'lab'
   and slug in ('slow-query', 'lost-edits', 'hands-free', 'neon-masks', 'cellforge', 'voice-to-text')
   and deleted_at is null;

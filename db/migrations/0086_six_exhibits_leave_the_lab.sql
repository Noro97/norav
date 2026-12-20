-- =============================================================================
-- norav CMS · 0086 · Six exhibits leave the Lab
--
-- Nothing here is live until a release publishes it (version 74).
--
-- The owner removed six exhibits for good on 2026-12-20: Bottleneck Globe
-- (globe), AXIOM//GRID (axiom), Voice State Cloud (avatar), Organic Pattern,
-- Black Hole and Cyber City. Their code leaves Creative-Lab once no published
-- page frames them.
--
--   1. The page lab/<id> of each goes to the Trash, with its section, as 0069
--      moved lab/tactile-glitch. vercel.json sends its address to /lab/ once
--      the site bakes this version.
--   2. The `lab` row of each goes to the Trash, one version on, so an editor
--      holding it from before gets a conflict rather than saving it back.
--
-- Each step finds only what it changes, so a second run changes nothing, and a
-- database without these rows or pages is left as it was.
-- =============================================================================

-- 1. ---------------------------------------------------------------------------
update pages
   set deleted_at = now()
 where slug in ('lab/globe', 'lab/axiom', 'lab/avatar', 'lab/organic-pattern', 'lab/black-hole', 'lab/cyber-city')
   and deleted_at is null;

-- 2. ---------------------------------------------------------------------------
update entries
   set deleted_at = now(),
       version = version + 1
 where collection = 'lab'
   and slug in ('globe', 'axiom', 'avatar', 'organic-pattern', 'black-hole', 'cyber-city')
   and deleted_at is null;

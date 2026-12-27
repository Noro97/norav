-- =============================================================================
-- norav CMS · 0106 · Arcade shows the new CryoGrid
--
-- Nothing here is live until a release publishes it.
--
-- Creative-Lab rebuilt another of Arcade's three games on 2026-12-27
-- (creative-lab#61): CryoGrid is a table of hot racks that the day's date builds, cooled
-- with fans alone. The poster of 0105 shows the old game's empty floor on its machine.
-- The card's name and line, in both languages, and its page's listing still hold.
--
-- The new poster is public/assets/lab/arcade-v3.webp. It goes in only where the card
-- still has the one of 0105: a picture someone has chosen since stays. A second run
-- changes nothing.
-- =============================================================================

update entries
   set data = data || '{"poster": "/assets/lab/arcade-v3.webp"}'::jsonb,
       version = version + 1
 where collection = 'lab'
   and slug = 'arcade'
   and deleted_at is null
   and data ->> 'poster' = '/assets/lab/arcade-v2.webp';

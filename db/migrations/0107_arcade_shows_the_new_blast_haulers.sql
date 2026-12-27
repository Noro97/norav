-- =============================================================================
-- norav CMS · 0107 · Arcade shows the new Blast Haulers
--
-- Nothing here is live until a release publishes it.
--
-- Creative-Lab rebuilt the last of Arcade's three games on 2026-12-27
-- (creative-lab#63): in Blast Haulers a blast shoves things into trucks, in a yard that
-- the day's date builds. The poster of 0106 shows the old game's yard on its machine.
-- The card's name and line, in both languages, and its page's listing still hold.
--
-- The new poster is public/assets/lab/arcade-v4.webp. It goes in only where the card
-- still has the one of 0106: a picture someone has chosen since stays. A second run
-- changes nothing.
-- =============================================================================

update entries
   set data = data || '{"poster": "/assets/lab/arcade-v4.webp"}'::jsonb,
       version = version + 1
 where collection = 'lab'
   and slug = 'arcade'
   and deleted_at is null
   and data ->> 'poster' = '/assets/lab/arcade-v3.webp';

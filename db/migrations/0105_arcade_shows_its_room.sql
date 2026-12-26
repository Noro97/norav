-- =============================================================================
-- norav CMS · 0105 · Arcade shows its room
--
-- Nothing here is live until a release publishes it.
--
-- Creative-Lab rebuilt the exhibit's entrance and one of its three games on 2026-12-27
-- (creative-lab#59): Arcade opens on a room of three machines with the day's levels on
-- their tables, and Echo is played by sound. The poster of 0071 shows the old lobby. The
-- card's name and line, in both languages, and its page's listing still hold: the date is
-- the seed, and three games build the same levels everywhere.
--
-- The poster of the new room is public/assets/lab/arcade-v2.webp. It goes in only where
-- the card still has the old one: a picture someone has chosen since stays. A second run
-- changes nothing.
-- =============================================================================

update entries
   set data = data || '{"poster": "/assets/lab/arcade-v2.webp"}'::jsonb,
       version = version + 1
 where collection = 'lab'
   and slug = 'arcade'
   and deleted_at is null
   and data ->> 'poster' = '/assets/lab/arcade-v1.webp';

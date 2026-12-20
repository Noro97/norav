-- =============================================================================
-- norav CMS · 0087 · The six exhibits leave the Trash
--
-- Nothing on the site changes: version 74 already went out without them.
--
-- 0086 moved six exhibits to the Trash, and on 2026-12-20 the owner asked for
-- them to be deleted from there too, knowing it can't be undone. This is the
-- Trash's "Delete for good" (cms/src/lib/trash.ts) for these twelve items, with
-- one difference: each page still holds its one exhibit section, which the
-- button refuses, and here it goes with its page.
--
-- Only what is in the Trash is deleted. A page or row of the same name that is
-- live, or that someone restored, is left as it is, and so is everything else
-- in the Trash. A second run finds nothing.
-- =============================================================================

-- 1. What their translations were reviewed against ------------------------------
-- It names them by id, with no key to cascade on, so it goes first.
with gone_pages as (
  select id from pages
   where slug in ('lab/globe', 'lab/axiom', 'lab/avatar', 'lab/organic-pattern', 'lab/black-hole', 'lab/cyber-city')
     and deleted_at is not null
), gone_rows as (
  select id from entries
   where collection = 'lab'
     and slug in ('globe', 'axiom', 'avatar', 'organic-pattern', 'black-hole', 'cyber-city')
     and deleted_at is not null
)
delete from translation_reviews
 where (unit_type = 'seo' and unit_id in (select id::text from gone_pages))
    or (unit_type = 'block' and unit_id in (select id::text from blocks where page_id in (select id from gone_pages)))
    or (unit_type = 'entry' and unit_id in (select id::text from gone_rows));

-- 2. The pages, with their sections and translations ----------------------------
delete from pages
 where slug in ('lab/globe', 'lab/axiom', 'lab/avatar', 'lab/organic-pattern', 'lab/black-hole', 'lab/cyber-city')
   and deleted_at is not null;

-- 3. The rows, with their translations ------------------------------------------
delete from entries
 where collection = 'lab'
   and slug in ('globe', 'axiom', 'avatar', 'organic-pattern', 'black-hole', 'cyber-city')
   and deleted_at is not null;

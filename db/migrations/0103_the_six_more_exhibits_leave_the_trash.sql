-- =============================================================================
-- norav CMS · 0103 · The six more exhibits leave the Trash
--
-- 0102 moved six exhibits to the Trash, and on 2026-12-26 the owner asked for
-- them to be deleted from there too, knowing it can't be undone. This does what
-- 0087 did for the six before them: the Trash's "Delete for good"
-- (cms/src/lib/trash.ts) for these twelve items, except that each page still
-- holds its one exhibit section, which goes with it.
--
-- The site shows its published version until the next release, so nothing on it
-- changes here. Only what is in the Trash is deleted: a page or row of the same
-- name that is live is left as it is, and so is everything else in the Trash. A
-- second run finds nothing.
-- =============================================================================

-- 1. What their translations were reviewed against ------------------------------
-- It names them by id, with no key to cascade on, so it goes first.
with gone_pages as (
  select id from pages
   where slug in ('lab/slow-query', 'lab/lost-edits', 'lab/hands-free', 'lab/neon-masks', 'lab/cellforge', 'lab/voice-to-text')
     and deleted_at is not null
), gone_rows as (
  select id from entries
   where collection = 'lab'
     and slug in ('slow-query', 'lost-edits', 'hands-free', 'neon-masks', 'cellforge', 'voice-to-text')
     and deleted_at is not null
)
delete from translation_reviews
 where (unit_type = 'seo' and unit_id in (select id::text from gone_pages))
    or (unit_type = 'block' and unit_id in (select id::text from blocks where page_id in (select id from gone_pages)))
    or (unit_type = 'entry' and unit_id in (select id::text from gone_rows));

-- 2. The pages, with their sections and translations ----------------------------
delete from pages
 where slug in ('lab/slow-query', 'lab/lost-edits', 'lab/hands-free', 'lab/neon-masks', 'lab/cellforge', 'lab/voice-to-text')
   and deleted_at is not null;

-- 3. The rows, with their translations ------------------------------------------
delete from entries
 where collection = 'lab'
   and slug in ('slow-query', 'lost-edits', 'hands-free', 'neon-masks', 'cellforge', 'voice-to-text')
   and deleted_at is not null;

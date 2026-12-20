-- =============================================================================
-- norav CMS · 0090 · The four demos leave the Trash
--
-- Nothing on the site changes: version 75 already went out without them.
--
-- 0088 moved the four demos' pages and the list of them on `/work` to the Trash,
-- and on 2026-12-20 the owner asked for them to be deleted from there too, knowing
-- it can't be undone. This is the Trash's "Delete for good" (cms/src/lib/trash.ts)
-- for these five items, with one difference: each page still holds its sections,
-- which the button refuses, and here they go with their page.
--
-- Only what is in the Trash is deleted. A page of the same name that is live, or
-- that someone restored, is left as it is, and so is everything else in the Trash,
-- an older list of the demos on the home page included. A second run finds nothing.
-- =============================================================================

-- What their translations were reviewed against names them by id, with no key to
-- cascade on, so it goes in the same statement. Sections and translations cascade.
with gone_pages as (
  select id from pages
   where slug in ('demos/nexusroute', 'demos/omnigrid', 'demos/filtergraph', 'demos/merchforge')
     and deleted_at is not null
), gone_lists as (
  -- Only a list of nothing but these demos.
  select b.id
    from blocks b
    join pages p on p.id = b.page_id
    join block_translations t on t.block_id = b.id and t.locale = 'en'
   where p.slug = 'work'
     and b.type = 'work_index'
     and b.deleted_at is not null
     and t.content @> '{"items": [{}]}'::jsonb
     and not exists (
           select 1
             from jsonb_array_elements(t.content -> 'items') as item
            where item ->> 'page' is null
               or item ->> 'page' not in ('demos/nexusroute', 'demos/omnigrid', 'demos/filtergraph', 'demos/merchforge')
         )
), reviews as (
  delete from translation_reviews
   where (unit_type = 'seo' and unit_id in (select id::text from gone_pages))
      or (unit_type = 'block' and unit_id in (
            select id::text from blocks where page_id in (select id from gone_pages)
            union all
            select id::text from gone_lists))
), lists as (
  delete from blocks where id in (select id from gone_lists)
)
delete from pages where id in (select id from gone_pages);

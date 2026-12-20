-- =============================================================================
-- norav CMS · 0089 · No section of the four demos is in use
--
-- The code of NexusRoute, OmniGrid, FilterGraph and MerchForge is gone, and so
-- are their eight block types. Publish refuses a section whose type the registry
-- doesn't have, so none may be left on a page that is in use.
--
-- In production this changes nothing: 0088 moved the four pages, and the
-- sections on them, to the Trash. A database built from the migrations alone
-- still has the demos at their old addresses, where 0015 put their text: there
-- those sections and pages go to the Trash here.
--
-- A second run finds nothing.
-- =============================================================================

with old_pages as (
  update pages
     set deleted_at = now()
   where slug in ('work/logistics', 'work/merch', 'work/ecommerce', 'work/omnigrid')
     and deleted_at is null
     -- One with any other section on it is somebody's page now.
     and not exists (
       select 1 from blocks b
        where b.page_id = pages.id
          and b.deleted_at is null
          and b.type not in ('logistics', 'logistics_detail', 'merch', 'merch_detail',
                             'ecommerce', 'ecommerce_detail', 'omnigrid', 'omnigrid_detail'))
  returning id
)
update blocks b
   set deleted_at = now()
  from pages p
 where p.id = b.page_id
   and p.deleted_at is null
   -- These go with their page, as they would from the CMS.
   and p.id not in (select id from old_pages)
   and b.deleted_at is null
   and b.type in ('logistics', 'logistics_detail', 'merch', 'merch_detail',
                  'ecommerce', 'ecommerce_detail', 'omnigrid', 'omnigrid_detail');

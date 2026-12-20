-- =============================================================================
-- norav CMS · 0083 · Contact loses its three tiles
--
-- Nothing here is live until the next release publishes it. The owner asked on
-- 2026-12-20 to take the section off Contact altogether: the open roles, the
-- time zone and the languages. The contact block above it says the first two,
-- and About says all three. It goes to the Trash, where the CMS can bring it
-- back, and the block type stays, since About uses it.
--
-- It is found by the anchor 0055 gave it, so a grid added to Contact later
-- stays, and a second run changes nothing.
-- =============================================================================

update blocks b
   set deleted_at = now(),
       version = version + 1
  from pages p
 where p.id = b.page_id
   and p.slug = 'contact'
   and p.deleted_at is null
   and b.type = 'bento_grid'
   and b.anchor_id = 'reach'
   and b.deleted_at is null;

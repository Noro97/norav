-- =============================================================================
-- norav CMS · 0079 · Work has no gallery, and no case study has a video
--
-- Nothing here is live until the next release publishes it. The owner asked on
-- 2026-12-18 to take the "Screens from the work." section off Work and the
-- videos off the whole site. The gallery goes to the Trash, where the CMS can
-- bring it back, and the block type stays.
--
-- Russian lays its words over English by place, and most of its rows name no
-- video. So the English list says which places go, and both languages lose the
-- same ones. A case study in the Trash loses them too: the CMS has no video field
-- any more, so a restored one would publish each poster as a screenshot.
-- Once English names no video, a second run changes nothing.
-- =============================================================================

update blocks b
   set deleted_at = now(),
       version = version + 1
  from pages p
 where p.id = b.page_id
   and p.slug = 'work'
   and p.deleted_at is null
   and b.type = 'gallery'
   and b.deleted_at is null;

with clips as (
  select t.block_id, array_agg(place) as places
    from block_translations t
    join blocks b on b.id = t.block_id
   cross join lateral jsonb_array_elements(t.content -> 'figures') with ordinality as figures(figure, place)
   where b.type = 'case_study'
     and t.locale = 'en'
     and figure ->> 'video' <> ''
   group by t.block_id
), changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{figures}', (
           select coalesce(jsonb_agg(figure order by place), '[]'::jsonb)
             from jsonb_array_elements(t.content -> 'figures') with ordinality as figures(figure, place)
            where place <> all (clips.places)))
    from clips
   where t.block_id = clips.block_id
     and jsonb_typeof(t.content -> 'figures') = 'array'
  returning t.block_id
)
update blocks set version = version + 1 where id in (select block_id from changed);

-- =============================================================================
-- norav CMS · 0076 · Nothing on the site links to /work/proof
--
-- Nothing here is live until the next release publishes it. The Proof case
-- study went to the Trash on 2026-12-16, and two visible sections still name
-- it: the fifth tile of the grid on About, which answers 404, and a row of the
-- list on Work, which the site skips. The owner asked on 2026-12-18 to remove
-- both. The tile keeps its words and loses its link; the row goes.
--
-- Russian lays its words over these, so it follows. Only sections still naming
-- the page change, so a second run changes nothing.
-- =============================================================================

with changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{tiles}', (
           select jsonb_agg(
                    case when tile ->> 'href' = '/work/proof' then tile || '{"href": ""}'::jsonb else tile end
                    order by place)
             from jsonb_array_elements(t.content -> 'tiles') with ordinality as tiles(tile, place)))
    from blocks b
    join pages p on p.id = b.page_id
   where b.id = t.block_id
     and p.slug = 'about'
     and p.deleted_at is null
     and b.type = 'bento_grid'
     and b.deleted_at is null
     and t.content -> 'tiles' @> '[{"href": "/work/proof"}]'::jsonb
  returning t.block_id
)
update blocks set version = version + 1 where id in (select block_id from changed);

with changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{items}', (
           select coalesce(jsonb_agg(item order by place), '[]'::jsonb)
             from jsonb_array_elements(t.content -> 'items') with ordinality as items(item, place)
            where item ->> 'page' is distinct from 'work/proof'))
    from blocks b
    join pages p on p.id = b.page_id
   where b.id = t.block_id
     and p.slug = 'work'
     and p.deleted_at is null
     and b.type = 'work_index'
     and b.deleted_at is null
     and t.content -> 'items' @> '[{"page": "work/proof"}]'::jsonb
  returning t.block_id
)
update blocks set version = version + 1 where id in (select block_id from changed);

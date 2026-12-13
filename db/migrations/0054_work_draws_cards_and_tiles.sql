-- =============================================================================
-- norav CMS · 0054 · /work draws cards and tiles
--
-- Written as a draft. Nothing here is live until a release publishes it.
--
-- S30 brings /work into the new system (docs/plan/milestone-4.md):
--
--   1. Its case-study list, the one anchored `case-studies`, draws cards, as the
--      home page's has since 0052.
--   2. Its demo list, anchored `demos`, draws tiles: smaller cards two across,
--      each demo's first frame over its words.
--   3. The home page's line under its case studies, which 0053 pointed at
--      `/work`, points at the demos there, `/work#demos`: the site now lands a
--      reader on the section an address names (D4).
--
-- Settings other than the layout, the pages listed and the words in every
-- language stay as they are, and so does every other block. Each block that
-- changes gets its version up by one, so an editor holding it from before gets a
-- conflict rather than writing it back.
--
-- A second run changes nothing: the lists draw their layouts already, and the
-- line links to `/work#demos`. A line someone has pointed elsewhere since is
-- kept. A database without `/work`, without the home page, or without one of
-- these lists is left as it was where that list would be.
-- =============================================================================

-- 1 and 2. /work's two lists.
update blocks b
   set settings = b.settings || jsonb_build_object('layout', layouts.layout),
       version = b.version + 1
  from pages p,
       (values ('case-studies', 'cards'), ('demos', 'tiles')) as layouts (anchor, layout)
 where p.id = b.page_id
   and p.slug = 'work'
   and b.type = 'work_index'
   and b.anchor_id = layouts.anchor
   and b.deleted_at is null
   and b.settings ->> 'layout' is distinct from layouts.layout;

-- 3. The home page's line, in whichever language holds it.
with relinked as (
  update block_translations t
     set content = t.content || '{"linkHref": "/work#demos"}'::jsonb
    from blocks b
    join pages p on p.id = b.page_id
   where t.block_id = b.id
     and p.slug = 'home'
     and b.type = 'work_index'
     and b.anchor_id = 'case-studies'
     and b.deleted_at is null
     and t.content ->> 'linkHref' = '/work'
  returning t.block_id
)
update blocks
   set version = version + 1
 where id in (select block_id from relinked);

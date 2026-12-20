-- =============================================================================
-- norav CMS · 0088 · The Lab takes the place of the four demos
--
-- Nothing here is live until a release publishes it.
--
-- The owner asked on 2026-12-20 to remove the four demos for good (NexusRoute,
-- OmniGrid, FilterGraph and MerchForge), and to show the Lab's exhibits on the
-- home page in their place: a belt of cards that moves by itself, under a title.
--
--   1. The home page gains a `lab_carousel` section after the case studies. Its
--      words are the ones the footer's Lab card already has, in both languages.
--      The case studies lose the line that led to the demos.
--   2. `/work` loses its list of demos, which goes to the Trash, and the words
--      about them: in the title, the line and the button of its intro, and in its
--      search description. Nothing is written in their place.
--   3. The four pages demos/<name> go to the Trash, their sections still on them.
--      Their code leaves the site once a release without them is live, and vercel.json
--      then sends their addresses to the Lab.
--
-- A title, a line or a description changes only where it is still the one named
-- here, so one the owner has rewritten stays. A link to the demos goes whatever
-- it says, since the list it led to goes. A second run changes nothing, and a database without
-- these pages is left as it was.
-- =============================================================================

-- 1. The home page ----------------------------------------------------------------
do $migration$
declare
  list record;
  section uuid;
begin
  select b.id, b.page_id, b.position into list
    from blocks b
    join pages p on p.id = b.page_id
   where p.slug = 'home'
     and p.deleted_at is null
     and b.type = 'work_index'
     and b.anchor_id = 'case-studies'
     and b.deleted_at is null;

  if list.id is null
     or exists (select 1 from blocks where page_id = list.page_id and type = 'lab_carousel' and deleted_at is null) then
    return;
  end if;

  -- Halfway to the next section, or a step on when the list is the last one.
  insert into blocks (page_id, type, position, anchor_id, settings, is_visible)
  select list.page_id, 'lab_carousel',
         (list.position + coalesce(min(position), list.position + 2000)) / 2,
         'experiments', '{"linkHref": "/lab/"}'::jsonb, true
    from blocks
   where page_id = list.page_id
     and deleted_at is null
     and position > list.position
  returning id into section;

  insert into block_translations (block_id, locale, content, status)
  values
    (section, 'en', $json${
      "title": "Experiments I build to learn.",
      "description": "Simulations, 3D and games that run in the browser. They live in a separate app, so none of their code loads until you open one.",
      "linkLabel": "Open the Lab"
    }$json$::jsonb, 'ready'),
    (section, 'ru', $json${
      "title": "Эксперименты, на которых я учусь.",
      "description": "Симуляции, 3D и игры, которые работают в браузере. Они живут в отдельном приложении, поэтому их код не загружается, пока вы не откроете одно из них. Lab — на английском.",
      "linkLabel": "Открыть Lab"
    }$json$::jsonb, 'ready');
end
$migration$;

-- The address is in the English copy, and Russian lays its words over it.
with linked as (
  select b.id
    from blocks b
    join pages p on p.id = b.page_id
    join block_translations t on t.block_id = b.id and t.locale = 'en'
   where p.slug = 'home'
     and p.deleted_at is null
     and b.type = 'work_index'
     and b.deleted_at is null
     and t.content ->> 'linkHref' = '/work#demos'
), changed as (
  update block_translations t
     set content = t.content - 'linkLabel' - 'linkHref'
    from linked
   where t.block_id = linked.id
)
update blocks set version = version + 1 where id in (select id from linked);

-- 2. /work --------------------------------------------------------------------------
-- Only a list of nothing but these demos.
update blocks b
   set deleted_at = now(),
       version = b.version + 1
  from pages p, block_translations t
 where p.id = b.page_id
   and p.slug = 'work'
   and p.deleted_at is null
   and b.type = 'work_index'
   and b.deleted_at is null
   and t.block_id = b.id
   and t.locale = 'en'
   and t.content @> '{"items": [{}]}'::jsonb
   and not exists (
         select 1
           from jsonb_array_elements(t.content -> 'items') as item
          where item ->> 'page' is null
             or item ->> 'page' not in ('demos/nexusroute', 'demos/omnigrid', 'demos/filtergraph', 'demos/merchforge')
       );

with intro as (
  select b.id
    from blocks b
    join pages p on p.id = b.page_id
   where p.slug = 'work'
     and p.deleted_at is null
     and b.type = 'projects_intro'
     and b.deleted_at is null
     and b.settings ->> 'linkHref' = '/work#demos'
), changed as (
  update block_translations t
     -- Russian may hold only some of the words, and a missing one stays missing.
     set content = t.content || jsonb_strip_nulls(jsonb_build_object(
           'title', case t.content ->> 'title'
             when 'Four projects, four demos.' then 'Four projects.'
             when 'Четыре проекта, четыре демо.' then 'Четыре проекта.'
             else t.content ->> 'title'
           end,
           'body', replace(replace(t.content ->> 'body',
             ' The demos run in your browser, on sample data.', ''),
             ' Демо работают в браузере, на тестовых данных.', ''),
           -- No words, no button.
           'linkLabel', ''))
    from intro
   where t.block_id = intro.id
)
update blocks
   set settings = settings || '{"linkHref": "/work"}'::jsonb,
       version = version + 1
 where id in (select id from intro);

update pages
   set seo = replace(replace(seo::text,
         ', and four live demos you can run in the browser.', '.'),
         ', и четыре живых демо, которые работают в браузере.', '.')::jsonb
 where slug = 'work'
   and deleted_at is null
   and (seo::text like '%, and four live demos you can run in the browser.%'
     or seo::text like '%, и четыре живых демо, которые работают в браузере.%');

-- 3. The pages ------------------------------------------------------------------------
update pages
   set deleted_at = now()
 where slug in ('demos/nexusroute', 'demos/omnigrid', 'demos/filtergraph', 'demos/merchforge')
   and deleted_at is null;

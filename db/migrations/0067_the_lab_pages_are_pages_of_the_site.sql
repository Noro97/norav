-- =============================================================================
-- norav CMS · 0067 · The Lab's pages are pages of the site
--
-- Nothing here is live until a release publishes it, and the owner reviews it
-- on the finished pages first (G3, D23).
--
-- The owner's decision of 2026-12-15 (G7): norav.dev draws /lab and each
-- exhibit's page itself, with the site's own menu and footer, and the exhibit
-- runs inside the page in a frame from the Lab's deployment (docs/plan/lab.md,
-- "The embed contract").
--
--   1. /lab is a page, with one lab_index section: the teaser's heading and
--      line, which the owner approved for the Lab, and the three groups
--      docs/plan/lab.md agreed, Projects, WebGL and Games.
--   2. Every visible row of the Lab collection that leads into the Lab gets a
--      page, lab/<id>, with one lab_exhibit section naming it. Its search
--      listing takes the exhibit's name and line. A hidden row gets none:
--      showing it again takes a page as well.
--   3. Every row that still leads to the Lab's hash route, /lab/#<id>, and has
--      a page from step 2, leads to that page, /lab/<id>, and is filed under its
--      group. A row with no live page, hidden or with its page in the Trash,
--      keeps its link, which lands on /lab. Its version goes up by
--      one, so an editor holding it from before gets a conflict rather than
--      writing the old link back.
--   4. Every card shows its exhibit as the Lab builds it now. The site's
--      posters were captured before the exhibits were rebuilt; the new ones
--      are the Lab's own (apps/portfolio/public/posters at its main e9c64bc),
--      copied to public/assets/lab as -v2, and -v1 stays for version 51. The
--      hover clips showed the old exhibits too, and the Lab has none newer,
--      so they go. qr-tree's poster is the Lab's already.
--
-- English only: vercel.json sends /ru/lab and everything under it to /lab/, so
-- no Russian copy is written. The Russian snapshot carries the English, which
-- no address shows.
--
-- Each step checks for what it adds or replaces, so a second run changes
-- nothing, and a row or a listing someone has edited since is kept. A database
-- without the site's pages, like the one the schema tests build before their
-- fixtures, is left as it was.
-- =============================================================================

do $migration$
declare
  index_page uuid;
  exhibit record;
  exhibit_page uuid;
  section uuid;
begin
-- Content means a seeded or imported site, which always has a hero.
if not exists (select 1 from blocks where type = 'hero' and deleted_at is null) then
  return;
end if;

-- 1. /lab --------------------------------------------------------------------
insert into pages (slug, status) values ('lab', 'published')
on conflict (slug) do nothing;

update pages set seo = $json${
  "en": {
    "title": "Lab — Norayr Avetisyan",
    "description": "Simulations, 3D and games that run in the browser. They live in a separate app, so none of their code loads until you open one."
  }
}$json$::jsonb
 where slug = 'lab' and deleted_at is null and (seo is null or seo = '{}'::jsonb);

select id into index_page from pages where slug = 'lab' and deleted_at is null;
if index_page is not null
   and not exists (select 1 from blocks where page_id = index_page and type = 'lab_index' and deleted_at is null) then
  insert into blocks (page_id, type, position, anchor_id, settings, is_visible)
  values (index_page, 'lab_index', 1000, null, '{}'::jsonb, true)
  returning id into section;
  insert into block_translations (block_id, locale, content, status)
  values (section, 'en', $json${
    "sectionLabel": "Lab",
    "title": "Experiments I build to learn.",
    "description": "Simulations, 3D and games that run in the browser. They live in a separate app, so none of their code loads until you open one.",
    "groups": { "projects": "Projects", "webgl": "WebGL", "games": "Games" }
  }$json$::jsonb, 'ready');
end if;

-- 2. A page for each exhibit ---------------------------------------------------
-- Only an id the site can take as an address: embed, assets and posters are the
-- paths vercel.json hands to the Lab's deployment.
for exhibit in
  select e.slug, t.data ->> 'title' as title, t.data ->> 'line' as line
    from entries e
    join entry_translations t on t.entry_id = e.id and t.locale = 'en'
   where e.collection = 'lab'
     and e.deleted_at is null
     and e.is_visible
     and e.slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     and e.slug not in ('embed', 'assets', 'posters')
     and e.data ->> 'href' in ('/lab/#' || e.slug, '/lab/' || e.slug)
   order by e.position
loop
  insert into pages (slug, status) values ('lab/' || exhibit.slug, 'published')
  on conflict (slug) do nothing;

  -- A listing's title holds 70 characters.
  update pages
     set seo = jsonb_build_object('en', jsonb_build_object(
           'title', case when length(exhibit.title) <= 64 then exhibit.title || ' — Lab' else left(exhibit.title, 70) end,
           'description', left(exhibit.line, 200)))
   where slug = 'lab/' || exhibit.slug and deleted_at is null and (seo is null or seo = '{}'::jsonb);

  select id into exhibit_page from pages where slug = 'lab/' || exhibit.slug and deleted_at is null;
  continue when exhibit_page is null
    or exists (select 1 from blocks where page_id = exhibit_page and type = 'lab_exhibit' and deleted_at is null);

  insert into blocks (page_id, type, position, anchor_id, settings, is_visible)
  values (exhibit_page, 'lab_exhibit', 1000, null, jsonb_build_object('exhibit', exhibit.slug), true)
  returning id into section;
  insert into block_translations (block_id, locale, content, status)
  values (section, 'en', '{"backLabel": "Lab", "fullscreenLabel": "Full screen", "exitLabel": "Exit full screen"}'::jsonb, 'ready');
end loop;
end
$migration$;

-- 3. Each row with a page leads to it, under its group --------------------------
-- The groups docs/plan/lab.md agreed, for the visible rows. A row this doesn't
-- name keeps no group and reads as a project. Only a row whose page step 2 made
-- or found is changed, so a database without the site's pages keeps its rows.
with grouped(slug, lab_group) as (
  values
    ('legal', 'projects'),
    ('axiom', 'projects'),
    ('thermal', 'projects'),
    ('camera', 'projects'),
    ('globe', 'projects'),
    ('avatar', 'projects'),
    ('qr-tree', 'projects'),
    ('tactile-glitch', 'webgl'),
    ('2048', 'games'),
    ('bomber', 'games')
)
update entries e
   set data = e.data
         || jsonb_build_object('href', '/lab/' || e.slug)
         || case
              when e.data ? 'group' then '{}'::jsonb
              else coalesce((select jsonb_build_object('group', g.lab_group) from grouped g where g.slug = e.slug), '{}'::jsonb)
            end,
       version = e.version + 1
 where e.collection = 'lab'
   and e.deleted_at is null
   and e.data ->> 'href' = '/lab/#' || e.slug
   and e.slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
   and e.slug not in ('embed', 'assets', 'posters')
   and exists (select 1 from pages p where p.slug = 'lab/' || e.slug and p.deleted_at is null);

-- 4. Each card shows the exhibit as it is now -------------------------------------
-- Only a row still showing its first poster: a picture an editor has chosen since
-- is kept, and a second run finds nothing.
with rebuilt(slug) as (
  values ('thermal'), ('globe'), ('axiom'), ('camera'), ('avatar'), ('legal'), ('tactile-glitch'), ('2048'), ('bomber')
)
update entries e
   set data = e.data
         || jsonb_build_object('poster', '/assets/lab/' || e.slug || '-v2.webp')
         || case when e.data ->> 'clip' = '/assets/lab/' || e.slug || '-v1.mp4' then '{"clip": ""}'::jsonb else '{}'::jsonb end,
       version = e.version + 1
  from rebuilt r
 where e.collection = 'lab'
   and e.deleted_at is null
   and e.slug = r.slug
   and e.data ->> 'poster' = '/assets/lab/' || e.slug || '-v1.webp'
   and exists (select 1 from blocks where type = 'hero' and deleted_at is null);

-- =============================================================================
-- norav CMS · 0071 · Arcade and Cyber City have pages, and 2048 and bomber leave
--
-- Nothing here is live until a release publishes it (version 57).
--
-- Creative-Lab made its last two exhibits of the plan public on 2026-12-16:
-- Arcade (creative-lab#30), whose lobby holds Blast Haulers, Echo and CryoGrid
-- and replaces 2048 and bomber on the public list, and Cyber City (#31). The
-- owner approved their copy the same day. Both are Games.
--
--   1. A row in the Lab collection for each, as 0070 added Black Hole and
--      Organic Pattern: its name and card line from the Lab's catalog
--      (packages/catalog/src/catalog.ts, `title` and `description`), byte for
--      byte, in English only; a poster from the Lab's build
--      (apps/portfolio/public/posters), copied to public/assets/lab as -v1; no
--      clip; the Games group; and its page for an address. Arcade takes the
--      place of 2048 and bomber, and Cyber City follows it. The Translations
--      screen lists their Russian as missing.
--   2. A page, lab/<id>, with one lab_exhibit section naming it, and a search
--      listing of its name and line, as 0067 wrote them.
--   3. The pages lab/2048 and lab/bomber go to the Trash, with their sections,
--      as 0069 moved lab/tactile-glitch. vercel.json sends both addresses to
--      /lab/arcade once the site bakes this version.
--   4. The `lab` rows for 2048 and bomber go to the Trash. Their copy and
--      posters stay with them. Each row's version goes up by one, so an editor
--      holding it from before gets a conflict rather than saving it back.
--
-- English only, as before: /ru/lab and everything under it redirect to /lab/.
-- Neither exhibit asks its frame for a camera or a microphone.
--
-- A row or a page that is there already is kept as it is, so a second run
-- changes nothing. A row someone has made by hand keeps its copy, and gets a
-- page only if it is visible and leads to one. A database without the site's
-- pages, like the one the schema tests build before their fixtures, gets no new
-- rows or pages. Steps 3 and 4 find only what they change.
-- =============================================================================

do $migration$
declare
  exhibit record;
  exhibit_page uuid;
  section uuid;
begin
-- Content means a seeded or imported site, which always has a hero.
if not exists (select 1 from blocks where type = 'hero' and deleted_at is null)
   or not exists (select 1 from entries where collection = 'lab' and deleted_at is null) then
  return;
end if;

-- 1. Two more rows ---------------------------------------------------------------
-- 2048 sits at 8000 and bomber at 9000 (0036).
insert into entries (collection, slug, position, is_visible, data)
select 'lab', n.slug, n.position, true,
       jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v1.webp', 'clip', '', 'group', 'games')
  from (values ('arcade', 8500), ('cyber-city', 9500)) as n(slug, position)
-- The unique index is partial, so the conflict target carries the same predicate.
on conflict (collection, slug) where deleted_at is null do nothing;

insert into entry_translations (entry_id, locale, data, status)
select e.id, 'en', jsonb_build_object('title', n.title, 'line', n.line), 'ready'
  from entries e
  join (values
    ('arcade',
     $title$Arcade$title$,
     $line$A daily challenge usually needs a server. Here today's date is the seed: three games build the same levels on every device, and your best stays on yours.$line$),
    ('cyber-city',
     $title$Cyber City$title$,
     $line$In most city games, traffic is a number. Here every car finds its own way to work and waits at your lights, so where you lay roads decides the commute.$line$)
  ) as n(slug, title, line) on n.slug = e.slug
 where e.collection = 'lab' and e.deleted_at is null
on conflict (entry_id, locale) do nothing;

-- 2. A page for each ----------------------------------------------------------------
for exhibit in
  select e.slug, t.data ->> 'title' as title, t.data ->> 'line' as line
    from entries e
    join entry_translations t on t.entry_id = e.id and t.locale = 'en'
   where e.collection = 'lab'
     and e.deleted_at is null
     and e.is_visible
     and e.slug in ('arcade', 'cyber-city')
     and e.data ->> 'href' = '/lab/' || e.slug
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

-- 3. ---------------------------------------------------------------------------
update pages
   set deleted_at = now()
 where slug in ('lab/2048', 'lab/bomber')
   and deleted_at is null;

-- 4. ---------------------------------------------------------------------------
update entries
   set deleted_at = now(),
       version = version + 1
 where collection = 'lab'
   and slug in ('2048', 'bomber')
   and deleted_at is null;

-- =============================================================================
-- norav CMS · 0068 · Three more Lab exhibits have pages
--
-- Nothing here is live until a release publishes it (version 53).
--
-- Creative-Lab made three more exhibits public on 2026-12-15: MODULOR
-- (creative-lab#20), aero (#21) and Hands-free (#22). The owner approved their
-- copy the same day. Each joins the site as 0065 and 0067 added the others:
--
--   1. A row in the Lab collection: its name and card line from the Lab's
--      catalog (packages/catalog/src/catalog.ts on its main, CATALOG_COMMIT), byte for
--      byte, in English only; a poster from the Lab's build
--      (apps/portfolio/public/posters), copied to public/assets/lab as -v1; no
--      clip; the Projects group; and its page for an address. All three go
--      after QR Tree and before the games. The Translations screen lists their
--      Russian as missing.
--   2. A page, lab/<id>, with one lab_exhibit section naming it, and a search
--      listing of its name and line, as 0067 wrote them.
--
-- English only, as before: /ru/lab and everything under it redirect to /lab/.
--
-- A row or a page that is there already is kept as it is, so a second run
-- changes nothing. A row someone has made by hand keeps its copy, and gets a
-- page only if it is visible and leads to one. A database without the site's
-- pages, like the one the schema tests build before their fixtures, is left as
-- it was.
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

-- 1. Three more rows -------------------------------------------------------------
insert into entries (collection, slug, position, is_visible, data)
select 'lab', n.slug, n.position, true,
       jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v1.webp', 'clip', '', 'group', 'projects')
  from (values ('modulor', 7600), ('aero', 7700), ('hands-free', 7800)) as n(slug, position)
-- The unique index is partial, so the conflict target carries the same predicate.
on conflict (collection, slug) where deleted_at is null do nothing;

insert into entry_translations (entry_id, locale, data, status)
select e.id, 'en', jsonb_build_object('title', n.title, 'line', n.line), 'ready'
  from entries e
  join (values
    ('modulor',
     $title$Modular Type Poster$title$,
     $line$Will the poster print as it looks? Type a word and export an A4 page in millimetres: every letter an outline, no font to go missing at the printer.$line$),
    ('aero',
     $title$Lift & Drag Tunnel$title$,
     $line$Why does a wing lift, and what happens when it tilts too far? Tilt it, swap it for a cylinder or draw your own shape, and watch a 2D flow model answer.$line$),
    ('hands-free',
     $title$Hands-free$title$,
     $line$Control a screen without touching it: point to move, pinch to click, carry to drag. One webcam, and the hand model runs in your browser.$line$)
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
     and e.slug in ('modulor', 'aero', 'hands-free')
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

-- =============================================================================
-- norav CMS · 0108 · Right Twice a Day has a page
--
-- Nothing here is live until a release publishes it.
--
-- Creative-Lab made one more exhibit public on 2026-12-28: Right Twice a Day
-- (creative-lab#65), whose id is chronos. The owner approved its copy the same
-- day, in English and the card's line in Russian.
--
--   1. A row in the Lab collection, as 0096 added its own: the name and the card
--      line from the Lab's catalog, byte for byte; the Russian line beside it,
--      recorded as reviewed against the English; a poster from the Lab's build,
--      copied to public/assets/lab as -v1; no clip; the Projects group; and its
--      page for an address. It stands between Take It Apart and Voice Booth, in
--      the place CELLFORGE left (0102).
--   2. A page, lab/chronos, with one lab_exhibit section naming it, and a search
--      listing of its name and line. English only: /ru/lab and everything under
--      it redirect to /lab/.
--
-- Its frame asks for neither the microphone nor the camera.
--
-- A row or a page that is there already is kept as it is, so a second run changes
-- nothing. A row someone has made by hand keeps its copy, and gets a page only if
-- it is visible and leads to one. A database without the site's pages gets neither.
-- =============================================================================

do $migration$
declare
  exhibit record;
  exhibit_page uuid;
  added uuid;
  section uuid;
begin
-- Content means a seeded or imported site, which always has a hero.
if not exists (select 1 from blocks where type = 'hero' and deleted_at is null)
   or not exists (select 1 from entries where collection = 'lab' and deleted_at is null) then
  return;
end if;

-- 1. The row -----------------------------------------------------------------------
-- showroom sits at 7850 and voice-booth at 7950 (0082).
insert into entries (collection, slug, position, is_visible, data)
values ('lab', 'chronos', 7900, true,
        '{"href": "/lab/chronos", "poster": "/assets/lab/chronos-v1.webp", "clip": "", "group": "projects"}'::jsonb)
-- The unique index is partial, so the conflict target carries the same predicate.
on conflict (collection, slug) where deleted_at is null do nothing
returning id into added;

if added is not null then
  insert into entry_translations (entry_id, locale, data, status) values
    (added, 'en', jsonb_build_object(
      'title', $title$Right Twice a Day$title$,
      'line', $line$Four watches are wrong, each for its own reason. One small lever can make them look right. Let a day pass and see which one it cured.$line$), 'ready'),
    (added, 'ru', jsonb_build_object(
      'line', $line$Четверо часов врут, каждые по своей причине. Один маленький рычажок может сделать вид, что они идут верно. Пропустите сутки и посмотрите, какие из них он вылечил.$line$), 'ready');

  insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at)
  select 'entry', t.entry_id::text, 'ru', t.data, now()
    from entry_translations t
   where t.entry_id = added and t.locale = 'en'
  on conflict (unit_type, unit_id, locale) do nothing;
end if;

-- 2. Its page ------------------------------------------------------------------------
select t.data ->> 'title' as title, t.data ->> 'line' as line
  into exhibit
  from entries e
  join entry_translations t on t.entry_id = e.id and t.locale = 'en'
 where e.collection = 'lab'
   and e.slug = 'chronos'
   and e.deleted_at is null
   and e.is_visible
   and e.data ->> 'href' = '/lab/chronos';
if not found then
  return;
end if;

insert into pages (slug, status) values ('lab/chronos', 'published')
on conflict (slug) do nothing;

-- A listing's title holds 70 characters.
update pages
   set seo = jsonb_build_object('en', jsonb_build_object(
         'title', case when length(exhibit.title) <= 64 then exhibit.title || ' — Lab' else left(exhibit.title, 70) end,
         'description', left(exhibit.line, 200)))
 where slug = 'lab/chronos' and deleted_at is null and (seo is null or seo = '{}'::jsonb);

select id into exhibit_page from pages where slug = 'lab/chronos' and deleted_at is null;
if exhibit_page is null
   or exists (select 1 from blocks where page_id = exhibit_page and type = 'lab_exhibit' and deleted_at is null) then
  return;
end if;

insert into blocks (page_id, type, position, anchor_id, settings, is_visible)
values (exhibit_page, 'lab_exhibit', 1000, null, '{"exhibit": "chronos"}'::jsonb, true)
returning id into section;
insert into block_translations (block_id, locale, content, status)
values (section, 'en', '{"backLabel": "Lab", "fullscreenLabel": "Full screen", "exitLabel": "Exit full screen"}'::jsonb, 'ready');
end
$migration$;

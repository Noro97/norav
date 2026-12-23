-- =============================================================================
-- norav CMS · 0093 · Voice to Text has a page
--
-- Nothing here is live until a release publishes it.
--
-- Creative-Lab made one more exhibit public on 2026-12-23: Voice to Text
-- (creative-lab#44). The owner approved its copy the same day, in English and
-- the card's line in Russian.
--
--   1. A row in the Lab collection, as 0085 added its two: the name and the card
--      line from the Lab's catalog, byte for byte; the Russian line beside it,
--      recorded as reviewed against the English, as 0091 did for the others; a
--      poster from the Lab's build, copied to public/assets/lab as -v1; no clip;
--      the Projects group; and its page for an address. It stands right after
--      Voice Booth, whose pair it is.
--   2. A page, lab/voice-to-text, with one lab_exhibit section naming it, and a
--      search listing of its name and line. English only: /ru/lab and everything
--      under it redirect to /lab/.
--
-- Its frame asks for the microphone: LISTENS in LabExhibit.tsx names it.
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
-- voice-booth sits at 7950 and arcade, the first of the Games, at 8500.
insert into entries (collection, slug, position, is_visible, data)
values ('lab', 'voice-to-text', 7975, true,
        '{"href": "/lab/voice-to-text", "poster": "/assets/lab/voice-to-text-v1.webp", "clip": "", "group": "projects"}'::jsonb)
-- The unique index is partial, so the conflict target carries the same predicate.
on conflict (collection, slug) where deleted_at is null do nothing
returning id into added;

if added is not null then
  insert into entry_translations (entry_id, locale, data, status) values
    (added, 'en', jsonb_build_object(
      'title', $title$Voice to Text$title$,
      'line', $line$A voice note of five minutes, and you need one address from it. Turn it into text, find the word and press the line to hear it. The recording is not uploaded.$line$), 'ready'),
    (added, 'ru', jsonb_build_object(
      'line', $line$Голосовое на пять минут, а нужен из него один адрес. Превратите его в текст, найдите слово и нажмите на строку, чтобы её услышать. Запись никуда не загружается.$line$), 'ready');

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
   and e.slug = 'voice-to-text'
   and e.deleted_at is null
   and e.is_visible
   and e.data ->> 'href' = '/lab/voice-to-text';
if not found then
  return;
end if;

insert into pages (slug, status) values ('lab/voice-to-text', 'published')
on conflict (slug) do nothing;

-- A listing's title holds 70 characters.
update pages
   set seo = jsonb_build_object('en', jsonb_build_object(
         'title', case when length(exhibit.title) <= 64 then exhibit.title || ' — Lab' else left(exhibit.title, 70) end,
         'description', left(exhibit.line, 200)))
 where slug = 'lab/voice-to-text' and deleted_at is null and (seo is null or seo = '{}'::jsonb);

select id into exhibit_page from pages where slug = 'lab/voice-to-text' and deleted_at is null;
if exhibit_page is null
   or exists (select 1 from blocks where page_id = exhibit_page and type = 'lab_exhibit' and deleted_at is null) then
  return;
end if;

insert into blocks (page_id, type, position, anchor_id, settings, is_visible)
values (exhibit_page, 'lab_exhibit', 1000, null, '{"exhibit": "voice-to-text"}'::jsonb, true)
returning id into section;
insert into block_translations (block_id, locale, content, status)
values (section, 'en', '{"backLabel": "Lab", "fullscreenLabel": "Full screen", "exitLabel": "Exit full screen"}'::jsonb, 'ready');
end
$migration$;

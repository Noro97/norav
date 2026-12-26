-- =============================================================================
-- norav CMS · 0100 · Lift & Drag Tunnel is Stall
--
-- Nothing here is live until a release publishes it.
--
-- Creative-Lab rebuilt the exhibit on 2026-12-26 (creative-lab#52): a plane whose nose
-- the visitor pulls up until the wing stops lifting, and saves by pushing the nose down.
-- The cylinder and the drawing the old line names are gone, and so is the old name. The
-- owner approved the new name and line the same day, in English and in Russian. Its
-- address, group and place stay.
--
--   1. The card's name and line, from the Lab's catalog, byte for byte, and the Russian
--      line beside them, recorded as reviewed against the English. The name is the same
--      in Russian, so that row has none.
--   2. The poster of the new exhibit, public/assets/lab/aero-v2.webp.
--   3. The title and description in its page's search listing.
--
-- Each changes only where it is still what the site had: the English card and the poster
-- of 0068, the Russian line of 0091. One someone has edited since stays, and a Russian
-- line edited by hand is marked behind the new English, as saving the English row in the
-- CMS marks it. A second run changes nothing.
-- =============================================================================

do $migration$
declare
  name_was constant text := $line$Lift & Drag Tunnel$line$;
  name_is constant text := $line$Stall$line$;
  en_was constant text := $line$Why does a wing lift, and what happens when it tilts too far? Tilt it, swap it for a cylinder or draw your own shape, and watch a 2D flow model answer.$line$;
  en_is constant text := $line$Pull the nose up until the wing lets go. Pulling harder won't save the plane. Pushing the nose down will.$line$;
  ru_was constant text := $line$Почему крыло создаёт подъёмную силу и что будет, если наклонить его слишком сильно? Наклоните его, замените цилиндром или нарисуйте свою форму: ответит двумерная модель потока.$line$;
  ru_is constant text := $line$Тяните нос вверх, пока крыло не отпустит воздух. Тянуть сильнее бесполезно. Самолёт спасает нос вниз.$line$;
  exhibit uuid;
  is_reworded boolean;
  is_redrawn boolean;
begin
select id into exhibit from entries where collection = 'lab' and slug = 'aero' and deleted_at is null;
if exhibit is null then
  return;
end if;

-- 1. The name and the line --------------------------------------------------------------
update entry_translations
   set data = data || jsonb_build_object('title', name_is, 'line', en_is)
 where entry_id = exhibit and locale = 'en' and data ->> 'title' = name_was and data ->> 'line' = en_was;
is_reworded := found;

if is_reworded then
  update entry_translations
     set data = data || jsonb_build_object('line', ru_is), status = 'ready'
   where entry_id = exhibit and locale = 'ru' and data ->> 'line' = ru_was;

  update entry_translations
     set status = 'stale'
   where entry_id = exhibit and locale = 'ru' and status = 'ready' and data ->> 'line' is distinct from ru_is;

  insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at)
  select 'entry', ru.entry_id::text, 'ru', en.data, now()
    from entry_translations ru
    join entry_translations en on en.entry_id = ru.entry_id and en.locale = 'en'
   where ru.entry_id = exhibit and ru.locale = 'ru' and ru.data ->> 'line' = ru_is
  on conflict (unit_type, unit_id, locale) do update
     set source = excluded.source, reviewed_at = excluded.reviewed_at, reviewed_by = null;
end if;

-- 2. The poster ------------------------------------------------------------------------
update entries
   set data = data || '{"poster": "/assets/lab/aero-v2.webp"}'::jsonb
 where id = exhibit and data ->> 'poster' = '/assets/lab/aero-v1.webp';
is_redrawn := found;

if is_reworded or is_redrawn then
  update entries set version = version + 1 where id = exhibit;
end if;

-- 3. The search listing ------------------------------------------------------------------
update pages
   set seo = jsonb_set(seo, '{en,title}', to_jsonb(name_is || ' — Lab'))
 where slug = 'lab/aero' and deleted_at is null and seo #>> '{en,title}' = name_was || ' — Lab';

update pages
   set seo = jsonb_set(seo, '{en,description}', to_jsonb(en_is))
 where slug = 'lab/aero' and deleted_at is null and seo #>> '{en,description}' = en_was;
end
$migration$;

-- =============================================================================
-- norav CMS · 0098 · Optic Lab is a portrait
--
-- Nothing here is live until a release publishes it.
--
-- Creative-Lab rebuilt the exhibit on 2026-12-25 (creative-lab#49): two friends at
-- different distances, one of them blurred, and a lens whose two rings are turned
-- until both are sharp. The focal length and the viewfinder the old line names are
-- gone. The owner approved the new line the same day, in English and in Russian. Its
-- name, address, group and place stay.
--
--   1. The card's line, from the Lab's catalog, byte for byte, and the Russian line
--      beside it, recorded as reviewed against the English.
--   2. The poster of the new exhibit, public/assets/lab/camera-v3.webp.
--   3. The description in its page's search listing, which is that line.
--
-- Each changes only where it is still what the site had: the English line of 0065,
-- the Russian of 0091, the poster of 0067. One someone has edited since stays, and a
-- Russian line edited by hand is marked behind the new English, as saving the English
-- row in the CMS marks it. A second run changes nothing.
-- =============================================================================

do $migration$
declare
  en_was constant text := $line$How much of the picture will be sharp? Change the aperture, focal length or focus, and a thin-lens model shows the depth of field as numbers and in the viewfinder.$line$;
  en_is constant text := $line$Two friends, one of them blurred. Turn the rings of a portrait lens until both faces are sharp and the lights behind them stay big.$line$;
  ru_was constant text := $line$Какая часть кадра будет резкой? Меняйте диафрагму, фокусное расстояние и фокус: модель тонкой линзы покажет глубину резкости в числах и в видоискателе.$line$;
  ru_is constant text := $line$Двое друзей, и один из них размыт. Крутите кольца портретного объектива, пока оба лица не станут резкими, а огни за ними останутся большими.$line$;
  exhibit uuid;
  is_reworded boolean;
  is_redrawn boolean;
begin
select id into exhibit from entries where collection = 'lab' and slug = 'camera' and deleted_at is null;
if exhibit is null then
  return;
end if;

-- 1. The line ------------------------------------------------------------------------
update entry_translations
   set data = data || jsonb_build_object('line', en_is)
 where entry_id = exhibit and locale = 'en' and data ->> 'line' = en_was;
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
   set data = data || '{"poster": "/assets/lab/camera-v3.webp"}'::jsonb
 where id = exhibit and data ->> 'poster' = '/assets/lab/camera-v2.webp';
is_redrawn := found;

if is_reworded or is_redrawn then
  update entries set version = version + 1 where id = exhibit;
end if;

-- 3. The search listing ------------------------------------------------------------------
update pages
   set seo = jsonb_set(seo, '{en,description}', to_jsonb(en_is))
 where slug = 'lab/camera' and deleted_at is null and seo #>> '{en,description}' = en_was;
end
$migration$;

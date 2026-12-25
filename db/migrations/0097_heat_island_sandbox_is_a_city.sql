-- =============================================================================
-- norav CMS · 0097 · Heat Island Sandbox is a city
--
-- Nothing here is live until a release publishes it.
--
-- Creative-Lab rebuilt the exhibit on 2026-12-25 (creative-lab#48): a city whose
-- buildings cast shade, ten trees to plant and a day to drag. The wind corridor the
-- old line asks about is gone. The owner approved the new line the same day, in
-- English and in Russian. Its name, address, group and place stay.
--
--   1. The card's line, from the Lab's catalog, byte for byte, and the Russian line
--      beside it, recorded as reviewed against the English.
--   2. The poster of the new exhibit, public/assets/lab/thermal-v3.webp.
--   3. The description in its page's search listing, which is that line.
--
-- Each changes only where it is still what the site had: the English line of 0065,
-- the Russian of 0091, the poster of 0067. One someone has edited since stays, and a
-- Russian line edited by hand is marked behind the new English, as saving the English
-- row in the CMS marks it. A second run changes nothing.
-- =============================================================================

do $migration$
declare
  en_was constant text := $line$Light roofs, trees or a wind corridor: which cools which street? Paint them on a generated district and watch the model's surface temperature answer in seconds.$line$;
  en_is constant text := $line$Ten trees, one hot street. Plant them, drag the sun from morning to night, and see which side needs them more.$line$;
  ru_was constant text := $line$Светлые крыши, деревья или ветровой коридор: что охладит какую улицу? Раскрасьте сгенерированный район, и модель за секунды покажет температуру поверхностей.$line$;
  ru_is constant text := $line$Десять деревьев и одна раскалённая улица. Посадите их, прокрутите солнце с утра до ночи и посмотрите, на какой стороне они нужнее.$line$;
  exhibit uuid;
  is_reworded boolean;
  is_redrawn boolean;
begin
select id into exhibit from entries where collection = 'lab' and slug = 'thermal' and deleted_at is null;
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
   set data = data || '{"poster": "/assets/lab/thermal-v3.webp"}'::jsonb
 where id = exhibit and data ->> 'poster' = '/assets/lab/thermal-v2.webp';
is_redrawn := found;

if is_reworded or is_redrawn then
  update entries set version = version + 1 where id = exhibit;
end if;

-- 3. The search listing ------------------------------------------------------------------
update pages
   set seo = jsonb_set(seo, '{en,description}', to_jsonb(en_is))
 where slug = 'lab/thermal' and deleted_at is null and seo #>> '{en,description}' = en_was;
end
$migration$;

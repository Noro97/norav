-- =============================================================================
-- norav CMS · 0099 · Adaptive AI Legal OS is Sign Here
--
-- Nothing here is live until a release publishes it.
--
-- Creative-Lab rebuilt the exhibit on 2026-12-26 (creative-lab#50): a lease signed with
-- five stamps while a robot prints notes on it, once on a page that grows with the notes
-- and once on a page that holds still. The cells and the shift counter the old line names
-- are gone, and so is the old name. The owner approved the new name and line the same day,
-- in English and in Russian. Its address, group and place stay.
--
--   1. The card's name and line, from the Lab's catalog, byte for byte, and the Russian
--      line beside them, recorded as reviewed against the English. The name is the same
--      in Russian, so that row has none.
--   2. The poster of the new exhibit, public/assets/lab/legal-v3.webp.
--   3. The title and description in its page's search listing.
--
-- Each changes only where it is still what the site had: the English card of 0065, the
-- Russian line of 0091, the poster of 0067. One someone has edited since stays, and a
-- Russian line edited by hand is marked behind the new English, as saving the English
-- row in the CMS marks it. A second run changes nothing.
-- =============================================================================

do $migration$
declare
  name_was constant text := $line$Adaptive AI Legal OS$line$;
  name_is constant text := $line$Sign Here$line$;
  en_was constant text := $line$Streamed AI answers that don't move the page: each cell reserves its declared shape before the first word, and the browser measures the layout shift live.$line$;
  en_is constant text := $line$An AI is still writing its notes while you sign a lease. On the usual page the line runs away from your stamp. On the second page it stays put.$line$;
  ru_was constant text := $line$Ответы ИИ приходят потоком, а страница не прыгает: каждая ячейка держит место под ответ ещё до первого слова, и браузер тут же измеряет сдвиг вёрстки.$line$;
  ru_is constant text := $line$ИИ ещё пишет заметки к договору, а вы его уже подписываете. На обычной странице строка убегает из-под печати. На второй стоит на месте.$line$;
  exhibit uuid;
  is_reworded boolean;
  is_redrawn boolean;
begin
select id into exhibit from entries where collection = 'lab' and slug = 'legal' and deleted_at is null;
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
   set data = data || '{"poster": "/assets/lab/legal-v3.webp"}'::jsonb
 where id = exhibit and data ->> 'poster' = '/assets/lab/legal-v2.webp';
is_redrawn := found;

if is_reworded or is_redrawn then
  update entries set version = version + 1 where id = exhibit;
end if;

-- 3. The search listing ------------------------------------------------------------------
update pages
   set seo = jsonb_set(seo, '{en,title}', to_jsonb(name_is || ' — Lab'))
 where slug = 'lab/legal' and deleted_at is null and seo #>> '{en,title}' = name_was || ' — Lab';

update pages
   set seo = jsonb_set(seo, '{en,description}', to_jsonb(en_is))
 where slug = 'lab/legal' and deleted_at is null and seo #>> '{en,description}' = en_was;
end
$migration$;

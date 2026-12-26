-- =============================================================================
-- norav CMS · 0101 · QR Tree is four trees, one for each season
--
-- Nothing here is live until a release publishes it.
--
-- Creative-Lab rebuilt the exhibit on 2026-12-26 (creative-lab#54): a cherry, a willow, a
-- maple and a pine whose leaves hang at different heights and line up into the code from
-- straight above. The test the old line spoke of is now the page itself, which reads every
-- tree before it shows it. The owner approved the new line the same day, in English and in
-- Russian. Its name, address, group and place stay.
--
--   1. The card's line, from the Lab's catalog, byte for byte, and the Russian line beside
--      it, recorded as reviewed against the English.
--   2. The poster of the new exhibit, public/assets/lab/qr-tree-v2.webp.
--   3. The description in its page's search listing.
--
-- Each changes only where it is still what the site had: the English line and the poster of
-- 0065, the Russian line of 0091. One someone has edited since stays, and a Russian line
-- edited by hand is marked behind the new English, as saving the English row in the CMS
-- marks it. A second run changes nothing.
-- =============================================================================

do $migration$
declare
  en_was constant text := $line$A tree whose crown is a working QR code: type a link, look from above, and download it as SVG or PNG. A test decodes every render back to its link.$line$;
  en_is constant text := $line$There's a link in this tree. Climb above it and the leaves line up into a QR code. Grow one from your own link, in any season.$line$;
  ru_was constant text := $line$Дерево с кроной из рабочего QR-кода: введите ссылку, посмотрите сверху и скачайте SVG или PNG. Тест считывает ссылку с каждого рендера.$line$;
  ru_is constant text := $line$В этом дереве спрятана ссылка. Поднимитесь над ним, и листья сложатся в QR-код. Можно вырастить дерево из своей ссылки, в любое время года.$line$;
  exhibit uuid;
  is_reworded boolean;
  is_redrawn boolean;
begin
select id into exhibit from entries where collection = 'lab' and slug = 'qr-tree' and deleted_at is null;
if exhibit is null then
  return;
end if;

-- 1. The line ----------------------------------------------------------------------------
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
   set data = data || '{"poster": "/assets/lab/qr-tree-v2.webp"}'::jsonb
 where id = exhibit and data ->> 'poster' = '/assets/lab/qr-tree-v1.webp';
is_redrawn := found;

if is_reworded or is_redrawn then
  update entries set version = version + 1 where id = exhibit;
end if;

-- 3. The search listing ------------------------------------------------------------------
update pages
   set seo = jsonb_set(seo, '{en,description}', to_jsonb(en_is))
 where slug = 'lab/qr-tree' and deleted_at is null and seo #>> '{en,description}' = en_was;
end
$migration$;

-- =============================================================================
-- norav CMS · 0112 · Yerkir shows the site as it is live now
--
-- Nothing here is live until a release publishes it. The owner asked on
-- 2026-12-28 for new screenshots of Yerkir. The redesign it showed as work in
-- progress is on yerkir-real.com now, with another home page than the one in
-- the case.
--
--   1. The case opens on the live home page, then the search and an estate's
--      page, each at desktop and phone width. The new CRM's list stays: it
--      looks the same today.
--   2. Yerkir's cards on / and /work show the live home page.
--   3. So does the picture shown where the case is shared.
--
-- The old files stay in the repository: a restore of an earlier version still
-- needs them. Each change checks for the picture it replaces, so a second run
-- changes nothing, and a case someone has given other pictures since is kept.
-- =============================================================================

do $migration$
declare
  shots constant jsonb := $json${
    "en": [
      {"image": "/assets/case-studies/yerkir/site-home-desktop-v1.webp", "video": "", "alt": "yerkir-real.com's home page in English: a search form over a photo of the city at dusk, and an invitation to list a property.", "caption": "The public site: the redesigned home page, live on yerkir-real.com.", "portrait": false, "autoplay": false},
      {"image": "/assets/case-studies/yerkir/site-home-phone-v1.webp", "video": "", "alt": "The same home page at phone width.", "caption": "", "portrait": true, "autoplay": false},
      {"image": "/assets/case-studies/yerkir/site-search-desktop-v1.webp", "video": "", "alt": "The search for apartments for sale: filters on the left, and cards with a photo, the price, rooms, area, floor and street.", "caption": "The public site: the search, with its filters, sorting, and cards or a list.", "portrait": false, "autoplay": false},
      {"image": "/assets/case-studies/yerkir/site-search-phone-v1.webp", "video": "", "alt": "The same search at phone width, its filters behind a button.", "caption": "", "portrait": true, "autoplay": false},
      {"image": "/assets/case-studies/yerkir/site-estate-desktop-v1.webp", "video": "", "alt": "The page of one apartment: its street and code, a gallery of photos, the details, and the price in three currencies.", "caption": "The public site: an estate's own page, with its photos, details and price.", "portrait": false, "autoplay": false},
      {"image": "/assets/case-studies/yerkir/site-estate-phone-v1.webp", "video": "", "alt": "The same apartment at phone width, with the price and a Call button kept at the bottom.", "caption": "", "portrait": true, "autoplay": false}
    ],
    "ru": [
      {"image": "/assets/case-studies/yerkir/site-home-desktop-v1.webp", "video": "", "alt": "Главная yerkir-real.com на английском: форма поиска поверх фото города в сумерках и приглашение разместить свой объект.", "caption": "Публичный сайт: новая главная, уже работает на yerkir-real.com.", "portrait": false, "autoplay": false},
      {"image": "/assets/case-studies/yerkir/site-home-phone-v1.webp", "video": "", "alt": "Та же главная на ширине телефона.", "caption": "", "portrait": true, "autoplay": false},
      {"image": "/assets/case-studies/yerkir/site-search-desktop-v1.webp", "video": "", "alt": "Поиск квартир на продажу: слева фильтры, справа карточки с фото, ценой, числом комнат, площадью, этажом и улицей.", "caption": "Публичный сайт: поиск с фильтрами, сортировкой, карточками или списком.", "portrait": false, "autoplay": false},
      {"image": "/assets/case-studies/yerkir/site-search-phone-v1.webp", "video": "", "alt": "Тот же поиск на ширине телефона, фильтры открываются кнопкой.", "caption": "", "portrait": true, "autoplay": false},
      {"image": "/assets/case-studies/yerkir/site-estate-desktop-v1.webp", "video": "", "alt": "Страница одной квартиры: улица и код, галерея фото, характеристики и цена в трёх валютах.", "caption": "Публичный сайт: страница объекта с фото, характеристиками и ценой.", "portrait": false, "autoplay": false},
      {"image": "/assets/case-studies/yerkir/site-estate-phone-v1.webp", "video": "", "alt": "Та же квартира на ширине телефона, цена и кнопка Call закреплены внизу.", "caption": "", "portrait": true, "autoplay": false}
    ]
  }$json$;
  old_home constant text := '/assets/case-studies/yerkir/redesign-home-desktop-v1.webp';
  old_phone constant text := '/assets/case-studies/yerkir/redesign-home-phone-v1.webp';
  old_share constant text := '/assets/share/yerkir-v1.jpg';

  ids uuid[];
  touched uuid[] := '{}';
begin
-- 1. The case ---------------------------------------------------------------------
-- Russian lays its words over English by place and may name no picture, so the
-- English list says which places change, and both languages change there.
with old as (
  select t.block_id,
         min(shown.place) filter (where shown.figure ->> 'image' = old_home) as first,
         array_agg(shown.place) filter (where shown.figure ->> 'image' in (old_home, old_phone)) as places
    from block_translations t
    join blocks b on b.id = t.block_id
    join pages p on p.id = b.page_id,
         jsonb_array_elements(t.content -> 'figures') with ordinality as shown (figure, place)
   where t.locale = 'en'
     and p.slug = 'work/yerkir'
     and p.deleted_at is null
     and b.type = 'case_study'
     and b.deleted_at is null
   group by t.block_id
  having count(*) filter (where shown.figure ->> 'image' = old_home) = 1
),
changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{figures}', (
           select jsonb_agg(put.figure order by put.place, put.step)
             from (
               select figure, place, 0 as step
                 from jsonb_array_elements(t.content -> 'figures') with ordinality as kept (figure, place)
                where place <> all (old.places)
               union all
               select figure, old.first, step
                 from jsonb_array_elements(shots -> t.locale) with ordinality as fresh (figure, step)
             ) as put))
    from old
   where t.block_id = old.block_id
     and shots ? t.locale
     and jsonb_typeof(t.content -> 'figures') = 'array'
  returning t.block_id
)
select array_agg(distinct block_id) into ids from changed;
touched := touched || coalesce(ids, '{}');

-- 2. Yerkir's cards -----------------------------------------------------------------
with changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{items}', (
           select jsonb_agg(case when item ->> 'image' = old_home
                                 then item || '{"image": "/assets/case-studies/yerkir/site-home-desktop-v1.webp"}'::jsonb
                                 else item end order by place)
             from jsonb_array_elements(t.content -> 'items') with ordinality as listed (item, place)))
    from blocks b
    join pages p on p.id = b.page_id
   where t.block_id = b.id
     and p.slug in ('home', 'work')
     and p.deleted_at is null
     and b.type = 'work_index'
     and b.deleted_at is null
     and t.content -> 'items' @> jsonb_build_array(jsonb_build_object('image', old_home))
  returning t.block_id
)
select array_agg(distinct block_id) into ids from changed;
touched := touched || coalesce(ids, '{}');

update blocks set version = version + 1 where id = any (touched);

insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at)
select 'block', ru.block_id::text, ru.locale, en.content, now()
  from block_translations ru
  join block_translations en on en.block_id = ru.block_id and en.locale = 'en'
 where ru.locale = 'ru'
   and ru.status = 'ready'
   and ru.block_id = any (touched)
on conflict (unit_type, unit_id, locale) do update
   set source = excluded.source, reviewed_at = excluded.reviewed_at, reviewed_by = null;

-- 3. The shared picture ---------------------------------------------------------------
update pages p
   set seo = (
         select jsonb_object_agg(locale, case when listing ->> 'ogImage' = old_share
                  then listing || jsonb_build_object('ogImage', '/assets/share/yerkir-v2.jpg', 'ogImageAlt', shots #> array[locale, '0', 'alt'])
                  else listing end)
           from jsonb_each(p.seo) as listed (locale, listing))
 where p.slug = 'work/yerkir'
   and p.deleted_at is null
   and (p.seo -> 'en' ->> 'ogImage' = old_share or p.seo -> 'ru' ->> 'ogImage' = old_share);
end
$migration$;

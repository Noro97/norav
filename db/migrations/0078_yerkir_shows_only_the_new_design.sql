-- =============================================================================
-- norav CMS · 0078 · Yerkir shows only the new design
--
-- Nothing here is live until the next release publishes it. 0077 put the
-- redesigned home page and the new CRM after the three pairs the case already
-- had, all of them the old public site. The owner asked on 2026-12-18 to take
-- the old ones off. So the case keeps the two new pairs, Yerkir's card on the
-- home page and on Work shows the new home page, and so does its picture in
-- Work's gallery, in the words the owner approved for the case.
--
-- The old files stay in the repository: a restore of an earlier version still
-- needs them. Russian lays its words over English by place, and most of its
-- rows name no picture. So the English list says which places change, and both
-- languages change there. Once English names no old picture, a second run
-- changes nothing. The case is left alone unless it has a new picture to show.
-- =============================================================================

with old (image) as (
  select '/assets/case-studies/yerkir/' || name || '-v1.webp'
    from unnest(array['home-desktop', 'home-phone', 'search-desktop', 'search-phone', 'estate-desktop', 'estate-phone']) as names(name)
),
gone as (
  select t.block_id, array_agg(figures.place) as places
    from block_translations t
    join blocks b on b.id = t.block_id
    join pages p on p.id = b.page_id,
         jsonb_array_elements(t.content -> 'figures') with ordinality as figures(figure, place)
   where t.locale = 'en'
     and p.slug = 'work/yerkir'
     and p.deleted_at is null
     and b.type = 'case_study'
     and b.deleted_at is null
     and t.content -> 'figures' @> '[{"image": "/assets/case-studies/yerkir/redesign-home-desktop-v1.webp"}]'::jsonb
     and figures.figure ->> 'image' in (select image from old)
   group by t.block_id
),
changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{figures}', (
           select coalesce(jsonb_agg(figure order by place), '[]'::jsonb)
             from jsonb_array_elements(t.content -> 'figures') with ordinality as figures(figure, place)
            where place <> all (gone.places)))
    from gone
   where t.block_id = gone.block_id
     and jsonb_typeof(t.content -> 'figures') = 'array'
  returning t.block_id
)
update blocks set version = version + 1 where id in (select block_id from changed);

with changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{items}', (
           select jsonb_agg(
                    case when item ->> 'image' = '/assets/case-studies/yerkir/estate-desktop-v1.webp'
                         then item || '{"image": "/assets/case-studies/yerkir/redesign-home-desktop-v1.webp"}'::jsonb
                         else item end
                    order by place)
             from jsonb_array_elements(t.content -> 'items') with ordinality as items(item, place)))
    from blocks b
    join pages p on p.id = b.page_id
   where b.id = t.block_id
     and p.slug in ('home', 'work')
     and p.deleted_at is null
     and b.type = 'work_index'
     and b.deleted_at is null
     and t.content -> 'items' @> '[{"image": "/assets/case-studies/yerkir/estate-desktop-v1.webp"}]'::jsonb
  returning t.block_id
)
update blocks set version = version + 1 where id in (select block_id from changed);

with fresh (locale, words) as (
  values
    ('en', $json${
      "alt": "The new home page in English: the headline \"Find your place in Armenia\", a search form and a city skyline.",
      "image": "/assets/case-studies/yerkir/redesign-home-desktop-v1.webp",
      "caption": "Yerkir Real Estate. The new home page: a redesign in progress, run locally on anonymised data."
    }$json$::jsonb),
    ('ru', $json${
      "alt": "Новая главная на английском: заголовок «Find your place in Armenia», форма поиска и силуэт города.",
      "caption": "Yerkir Real Estate. Новая главная: редизайн в работе, запущен локально на обезличенных данных."
    }$json$::jsonb)
),
shown as (
  select t.block_id, array_agg(images.place) as places
    from block_translations t
    join blocks b on b.id = t.block_id
    join pages p on p.id = b.page_id,
         jsonb_array_elements(t.content -> 'images') with ordinality as images(image, place)
   where t.locale = 'en'
     and p.slug = 'work'
     and p.deleted_at is null
     and b.type = 'gallery'
     and b.deleted_at is null
     and images.image ->> 'image' = '/assets/case-studies/yerkir/search-desktop-v1.webp'
   group by t.block_id
),
changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{images}', (
           select coalesce(jsonb_agg(case when place = any (shown.places) then image || fresh.words else image end order by place), '[]'::jsonb)
             from jsonb_array_elements(t.content -> 'images') with ordinality as images(image, place)))
    from shown, fresh
   where t.block_id = shown.block_id
     and t.locale = fresh.locale
     and jsonb_typeof(t.content -> 'images') = 'array'
  returning t.block_id
)
update blocks set version = version + 1 where id in (select block_id from changed);

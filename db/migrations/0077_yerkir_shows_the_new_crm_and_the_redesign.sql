-- =============================================================================
-- norav CMS · 0077 · The Yerkir case shows the new CRM and the redesign
--
-- Nothing here is live until the next release publishes it, and the release
-- waits for the deploy that carries the pictures. Two pairs, a desktop and a
-- phone shot each, go after the figures the case already has: the public
-- site's redesigned home page and the new CRM's list of apartments. Both were
-- taken from a local run on anonymized data, and the captions say so (D3). The
-- rows of the CRM's table are smeared in the picture itself, because the
-- agency's listings aren't ours to show. The owner approved the pictures and the words on
-- 2026-12-18. The case goes from six figures to ten, the most its block takes.
--
-- Russian has a list of its own, so each language gets its own words. A case
-- that already shows one of these pictures is left alone, so a second run
-- changes nothing.
-- =============================================================================

with added (locale, figures) as (
  values
    ('en', $json$[
      {
        "alt": "The new home page in English: the headline \"Find your place in Armenia\", a search form and a city skyline.",
        "image": "/assets/case-studies/yerkir/redesign-home-desktop-v1.webp",
        "video": "",
        "caption": "The new home page: a redesign in progress, run locally on anonymised data.",
        "autoplay": false,
        "portrait": false
      },
      {
        "alt": "The same new home page at phone width.",
        "image": "/assets/case-studies/yerkir/redesign-home-phone-v1.webp",
        "video": "",
        "caption": "",
        "autoplay": false,
        "portrait": true
      },
      {
        "alt": "The new CRM in English: the sections on the left, and a table of apartments with the data in its rows blurred.",
        "image": "/assets/case-studies/yerkir/crm-list-desktop-v1.webp",
        "video": "",
        "caption": "The new CRM: the list of apartments for sale, run locally on anonymised data.",
        "autoplay": false,
        "portrait": false
      },
      {
        "alt": "The same list at phone width.",
        "image": "/assets/case-studies/yerkir/crm-list-phone-v1.webp",
        "video": "",
        "caption": "",
        "autoplay": false,
        "portrait": true
      }
    ]$json$::jsonb),
    ('ru', $json$[
      {
        "alt": "Новая главная на английском: заголовок «Find your place in Armenia», форма поиска и силуэт города.",
        "image": "/assets/case-studies/yerkir/redesign-home-desktop-v1.webp",
        "video": "",
        "caption": "Новая главная: редизайн в работе, запущен локально на обезличенных данных.",
        "autoplay": false,
        "portrait": false
      },
      {
        "alt": "Та же новая главная на ширине телефона.",
        "image": "/assets/case-studies/yerkir/redesign-home-phone-v1.webp",
        "video": "",
        "caption": "",
        "autoplay": false,
        "portrait": true
      },
      {
        "alt": "Новая CRM на английском: меню разделов слева, справа таблица квартир, данные в строках размыты.",
        "image": "/assets/case-studies/yerkir/crm-list-desktop-v1.webp",
        "video": "",
        "caption": "Новая CRM: список квартир на продажу, запущена локально на обезличенных данных.",
        "autoplay": false,
        "portrait": false
      },
      {
        "alt": "Тот же список на ширине телефона.",
        "image": "/assets/case-studies/yerkir/crm-list-phone-v1.webp",
        "video": "",
        "caption": "",
        "autoplay": false,
        "portrait": true
      }
    ]$json$::jsonb)
),
changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{figures}', (t.content -> 'figures') || added.figures)
    from added, blocks b
    join pages p on p.id = b.page_id
   where b.id = t.block_id
     and t.locale = added.locale
     and p.slug = 'work/yerkir'
     and p.deleted_at is null
     and b.type = 'case_study'
     and b.deleted_at is null
     and jsonb_typeof(t.content -> 'figures') = 'array'
     and not exists (
       select 1
         from jsonb_array_elements(t.content -> 'figures') as shown(figure)
         join jsonb_array_elements(added.figures) as fresh(figure)
           on shown.figure ->> 'image' = fresh.figure ->> 'image')
  returning t.block_id
)
update blocks set version = version + 1 where id in (select block_id from changed);

-- =============================================================================
-- norav CMS · 0073 · A case study's link preview is its lead screenshot
--
-- Nothing here is live until a release publishes it (version 59). The owner
-- asked on 2026-12-16 that case studies share their lead screenshots rather
-- than the drawn text card (stage 2, item 15).
--
-- Each case with screenshots names, in both languages, a 1200×630 JPEG cut
-- from its first figure (public/assets/share/<case>-v1.jpg), and
-- describes it with that figure's alt, which the owner approved with the case.
-- A JPEG of the exact size: link previews drop WebP, and the CMS refuses it as
-- a share image. Proof has no screenshot yet, so it keeps the drawn card.
--
-- A page whose listing already names an image in either language keeps it,
-- and a page without both languages' listings is left alone, so a second run
-- and a bare database change nothing.
-- =============================================================================

do $migration$
declare
  shares jsonb := $json$[
  {
    "slug": "work/yerkir",
    "image": "/assets/share/yerkir-v1.jpg",
    "alt": {
      "en": "yerkir-real.com's home page in English: the agency's menu, and one search across apartments, commercial property, land and houses, for sale or for rent.",
      "ru": "Главная страница yerkir-real.com на английском: меню агентства и один поиск по квартирам, коммерческим помещениям, участкам и домам, на продажу или в аренду."
    }
  },
  {
    "slug": "work/nova-prism",
    "image": "/assets/share/nova-prism-v1.jpg",
    "alt": {
      "en": "Nova Prism's landing page: the headline \"Five markets. One account.\" beside a panel of five prices, over a scrolling ticker.",
      "ru": "Лендинг Nova Prism: заголовок «Five markets. One account.» рядом с панелью из пяти цен, над бегущей строкой котировок."
    }
  },
  {
    "slug": "work/norav",
    "image": "/assets/share/norav-v1.jpg",
    "alt": {
      "en": "norav.dev's home page at 1440 px: the name in large type, the headline and the open-to-work line on the left, the portrait on the right.",
      "ru": "Главная norav.dev на 1440 px: имя крупным шрифтом, заголовок и строка о поиске работы слева, портрет справа."
    }
  },
  {
    "slug": "work/yerevan-hood",
    "image": "/assets/share/yerevan-hood-v1.jpg",
    "alt": {
      "en": "The title screen: the Yerevan Hood logo, a menu of Play, Trophies, Moves and Settings, and Davo in a navy tracksuit on a street of pink tuff buildings.",
      "ru": "Титульный экран: логотип Yerevan Hood, меню «Играть», «Трофеи», «Приёмы», «Настройки» и Даво в синем спортивном костюме на улице из розового туфа."
    }
  }
]$json$::jsonb;
  share jsonb;
begin
for share in select value from jsonb_array_elements(shares) loop
  update pages
     set seo = seo || jsonb_build_object(
           'en', (seo -> 'en') || jsonb_build_object('ogImage', share ->> 'image', 'ogImageAlt', share #>> '{alt,en}'),
           'ru', (seo -> 'ru') || jsonb_build_object('ogImage', share ->> 'image', 'ogImageAlt', share #>> '{alt,ru}'))
   where slug = share ->> 'slug'
     and deleted_at is null
     and jsonb_typeof(seo -> 'en') = 'object'
     and jsonb_typeof(seo -> 'ru') = 'object'
     and coalesce(seo #>> '{en,ogImage}', '') = ''
     and coalesce(seo #>> '{ru,ogImage}', '') = '';
end loop;
end
$migration$;

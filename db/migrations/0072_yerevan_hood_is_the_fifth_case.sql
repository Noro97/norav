-- =============================================================================
-- norav CMS · 0072 · Yerevan Hood is the fifth case, and /work shows every project
--
-- Nothing here is live until a release publishes it (version 58). The owner
-- approved this copy on 2026-12-16 (G3), and Yerevan Hood as a fifth case
-- study (D3, G7).
--
--   1. /work/yerevan-hood is a new page: the case study of the browser game the
--      owner builds alone, and the ask. Its facts were read from the game's
--      code on 2026-12-16 (docs/plan/facts.md). Its art is AI-generated with
--      Google's image model and every sound is synthesized in the browser; the
--      page says so in those words, and never calls the art hand-painted.
--   2. The case-study lists on / and /work end with it, shown by its night
--      street, and Nova Prism's card gets its trading screen.
--   3. /work's intro counts five projects.
--   4. /work's gallery shows one screen of each project, the newer files.
--   5. /work's numbers trade Nova Prism's Socket.IO events for Yerkir's tests.
--   6. /work's tools trade Socket.IO and Drizzle for PixiJS and Django.
--   7. /work/yerkir no longer names where the CRM is served from.
--
-- English rows hold the whole copy; Russian rows hold only what a translator
-- owns, with lists aligned to English by index. Every block that changes gets
-- its version up by one, so an editor holding it from before gets a conflict
-- rather than writing it back.
--
-- Each change checks for what it replaces, so a second run changes nothing and
-- a field someone has edited since is kept. A database without the site's
-- pages, like the one the schema tests build before their fixtures, is left as
-- it was.
-- =============================================================================

do $migration$
declare
  hood_page jsonb := $plan$[
    {
      "type": "case_study",
      "anchor": null,
      "settings": {},
      "en": {
        "sectionLabel": "Case study",
        "title": "Yerevan Hood",
        "description": "A 2D beat-'em-up set in Kond, Yerevan: three chapters, six modes, three languages. PixiJS with no build step, AI-generated art (Google's image model), every sound synthesized in the browser.",
        "techStack": [
          { "name": "PixiJS" },
          { "name": "JavaScript" },
          { "name": "Web Audio API" },
          { "name": "Gamepad API" },
          { "name": "Node test runner" },
          { "name": "Puppeteer" },
          { "name": "Vercel" }
        ],
        "context": "Yerevan Hood is a 2D beat-'em-up set in Kond, an old district of Yerevan. Davo goes after the crew that took his grandfather's war medal, through three chapters, nine waves and three bosses. Besides the story there's co-op for two, a 1v1 duel, an endless Night Yard, a Boss Rush and a training Dojo, in Armenian, Russian and English. I've built it alone since June 2026. The art is AI-generated with Google's image model, all sound is synthesized in the browser, and it plays on a desktop with a keyboard or a gamepad.",
        "problem": "A brawler is only as good as its feel: a hit lands on the right frame, enemies take turns instead of piling on, and a change to one move can quietly break another. I wanted that in a browser tab, with nothing to install, from one person doing the code, the art direction and the sound.",
        "diagram": "",
        "diagramCaption": "",
        "figures": [
          {
            "image": "/assets/case-studies/yerevan-hood/title-desktop-v1.webp",
            "video": "",
            "alt": "The title screen: the Yerevan Hood logo, a menu of Play, Trophies, Moves and Settings, and Davo in a navy tracksuit on a street of pink tuff buildings.",
            "caption": "The title screen, with the language switch and the pads' status at the top.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/yerevan-hood/street-desktop-v1.webp",
            "video": "",
            "alt": "Davo knocks down a thug on Kond's street at dusk, with damage numbers over them and \"×6 Heating up!\" at the top.",
            "caption": "Chapter one, on Kond's street: a combo raises the style rank.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/yerevan-hood/night-desktop-v1.webp",
            "video": "",
            "alt": "The same street at night in the rain: Davo and three enemies in the cone of a street lamp.",
            "caption": "Night mode: rain, and light only under the street lamps.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/yerevan-hood/yard-desktop-v1.webp",
            "video": "",
            "alt": "A courtyard at night with string lights, a fountain and a vine-covered arbour, Mount Ararat behind; Davo against four enemies.",
            "caption": "Night Yard: endless waves in a Yerevan courtyard.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/yerevan-hood/setup-desktop-v1.webp",
            "video": "",
            "alt": "The Fight setup panel: Story, 2P co-op, 1v1 duel, Night Yard, Boss Rush and Dojo, the fighters Davo, Hayk and Vardan, a chapter, a difficulty and modifiers.",
            "caption": "Fight setup: six modes, three fighters, difficulty and run modifiers.",
            "portrait": false,
            "autoplay": false
          }
        ],
        "decisions": [
          {
            "title": "No build step",
            "body": "The game is plain ES modules. PixiJS 8 comes from a CDN through an import map, so the repository is what's served: Vercel and GitHub Pages host it as static files, and it installs as an app from Chrome. The cost: it needs the network on first load, and nothing trims the code before it ships."
          },
          {
            "title": "Synthesize every sound",
            "body": "There's no audio file in the repository. Hits, voices, rain and the music, boss themes included, are built from oscillators and noise with the Web Audio API. The game stays small and every sound can be tuned in code. The cost: each sound is code to write, and it's an approximation of the instrument."
          },
          {
            "title": "Replay the game to test it",
            "body": "The simulation can step frames on its own, so a seeded bot plays three runs, from the start, from wave 6 and from wave 9, and a digest of the game's state must match the recorded run. A change to combat that shifts anything shows up as a changed digest. 24 unit-test files cover the rules underneath."
          }
        ],
        "metrics": [
          { "label": "waves in three chapters, three bosses", "value": "9" },
          { "label": "modes, from story to Boss Rush", "value": "6" },
          { "label": "audio files: every sound is synthesized", "value": "0" },
          { "label": "seeded runs checked against recordings", "value": "3" }
        ],
        "outcome": "It's live at yerevan-hood.vercel.app, and the code is on GitHub. On 14 December 2026 it had 24 unit-test files and three recorded playthroughs, run by npm run check with the linter.",
        "retro": "",
        "links": [
          { "label": "Play in the browser", "href": "https://yerevan-hood.vercel.app" },
          { "label": "The code on GitHub", "href": "https://github.com/Noro97/yerevan-hood" }
        ]
      },
      "ru": {
        "sectionLabel": "Кейс",
        "title": "Yerevan Hood",
        "description": "2D-битэмап в ереванском Конде: три главы, шесть режимов, три языка. PixiJS без сборки, арт сгенерирован ИИ (модель изображений Google), каждый звук синтезируется в браузере.",
        "context": "Yerevan Hood — 2D-битэмап в Конде, старом районе Еревана. Даво идёт за бандой, которая забрала дедушкину военную медаль: три главы, девять волн и три босса. Кроме сюжета есть кооператив на двоих, дуэль один на один, бесконечный Ночной двор, Boss Rush и тренировочный Додзё, на армянском, русском и английском. Я делаю её один с июня 2026 года. Арт сгенерирован ИИ моделью изображений Google, весь звук синтезируется в браузере, играть — на компьютере с клавиатурой или геймпадом.",
        "problem": "Битэмап хорош настолько, насколько хорошо ощущается: удар попадает в нужный кадр, враги нападают по очереди, а не толпой, и правка одного приёма может незаметно сломать другой. Я хотел этого во вкладке браузера, без установки, силами одного человека: код, арт-дирекшн и звук.",
        "diagramCaption": "",
        "figures": [
          {
            "alt": "Титульный экран: логотип Yerevan Hood, меню «Играть», «Трофеи», «Приёмы», «Настройки» и Даво в синем спортивном костюме на улице из розового туфа.",
            "caption": "Титульный экран: сверху выбор языка и статус геймпадов."
          },
          {
            "alt": "Даво сбивает с ног громилу на улице Конда в сумерках; над ними цифры урона, сверху «×6 Heating up!».",
            "caption": "Первая глава, улица Конда: комбо поднимает ранг стиля."
          },
          {
            "alt": "Та же улица ночью под дождём: Даво и трое врагов в круге света фонаря.",
            "caption": "Ночной режим: дождь, и свет только под фонарями."
          },
          {
            "alt": "Ночной двор с гирляндами, фонтаном и беседкой в винограде, за ним Арарат; Даво против четырёх врагов.",
            "caption": "Ночной двор: бесконечные волны в ереванском дворе."
          },
          {
            "alt": "Панель перед боем: сюжет, кооператив, дуэль, Ночной двор, Boss Rush и Додзё, бойцы Даво, Айк и Вардан, глава, сложность и модификаторы.",
            "caption": "Перед боем: шесть режимов, три бойца, сложность и модификаторы."
          }
        ],
        "decisions": [
          {
            "title": "Без сборки",
            "body": "Игра — обычные ES-модули. PixiJS 8 загружается с CDN через import map, поэтому что лежит в репозитории, то и отдаётся: Vercel и GitHub Pages раздают её как статику, а из Chrome она ставится как приложение. Цена: при первой загрузке нужна сеть, и ничто не ужимает код перед выкладкой."
          },
          {
            "title": "Каждый звук — синтез",
            "body": "В репозитории нет ни одного аудиофайла. Удары, голоса, дождь и музыка, включая темы боссов, собираются из осцилляторов и шума через Web Audio API. Игра остаётся лёгкой, а любой звук настраивается в коде. Цена: каждый звук нужно написать, и это лишь приближение к живому инструменту."
          },
          {
            "title": "Тестировать игру повтором",
            "body": "Симуляцию можно прогонять по кадрам без экрана, поэтому бот с фиксированным seed играет три забега — с начала, с 6-й и с 9-й волны, — и сводка состояния игры должна совпасть с записанной. Любая правка боя, которая что-то сдвигает, видна как изменившаяся сводка. Правила под ней покрывают 24 файла юнит-тестов."
          }
        ],
        "metrics": [
          { "label": "волн в трёх главах, три босса" },
          { "label": "режимов, от сюжета до Boss Rush" },
          { "label": "аудиофайлов: каждый звук синтезирован" },
          { "label": "забега с seed сверяются с записью" }
        ],
        "outcome": "Игра работает на yerevan-hood.vercel.app, код — на GitHub. На 14 декабря 2026 года в ней 24 файла юнит-тестов и три записанных забега; их вместе с линтером запускает npm run check.",
        "retro": "",
        "links": [
          { "label": "Играть в браузере" },
          { "label": "Код на GitHub" }
        ]
      }
    },
    {
      "type": "cta_banner",
      "anchor": "yerevan-hood-cta",
      "settings": { "tone": "raised", "primaryHref": "/contact", "secondaryHref": "/cv" },
      "en": {
        "backdrop": "Hello",
        "title": "Hiring a senior fullstack engineer?",
        "body": "Write a line about the team and the problem. Email reaches me fastest.",
        "primaryLabel": "Get in touch",
        "secondaryLabel": "Download the CV (PDF)"
      },
      "ru": {
        "backdrop": "Привет",
        "title": "Ищете senior fullstack-инженера?",
        "body": "Напишите пару строк о команде и задаче. Быстрее всего я отвечаю на почту.",
        "primaryLabel": "Написать мне",
        "secondaryLabel": "Скачать CV (PDF, на английском)"
      }
    }
  ]$plan$::jsonb;

  gallery_en jsonb := $json$[
    {
      "image": "/assets/case-studies/yerkir/search-desktop-v1.webp",
      "href": "/work/yerkir",
      "alt": "yerkir-real.com's search: filters on the left, and a card for each apartment with its photo, price, district and street.",
      "caption": "Yerkir Real Estate: the public site's search."
    },
    {
      "image": "/assets/case-studies/nova-prism/trading-desktop-v2.webp",
      "href": "/work/nova-prism",
      "alt": "The client portal's trading screen: a BTC/USD candle chart, the account's margin figures across the top, and an order form at 10x leverage showing the margin it needs.",
      "caption": "Nova Prism: the trading screen, on a seeded sample account."
    },
    {
      "image": "/assets/case-studies/norav/compare-desktop-v1.webp",
      "href": "/work/norav",
      "alt": "The CMS history comparing version 46 with version 47: /about's order of sections before and after, and the sections added, in English and in Russian.",
      "caption": "norav.dev: two published versions, compared section by section."
    },
    {
      "image": "/assets/case-studies/yerevan-hood/night-desktop-v1.webp",
      "href": "/work/yerevan-hood",
      "alt": "Yerevan Hood at night in the rain: Davo and three enemies in the cone of a street lamp on Kond's street.",
      "caption": "Yerevan Hood: night mode on Kond's street."
    },
    {
      "image": "/assets/case-studies/yerevan-hood/yard-desktop-v1.webp",
      "href": "/work/yerevan-hood",
      "alt": "Yerevan Hood's Night Yard: a courtyard with string lights, a fountain and a vine-covered arbour, Mount Ararat behind; Davo against four enemies.",
      "caption": "Yerevan Hood: the Night Yard, endless waves in a courtyard."
    }
  ]$json$::jsonb;

  gallery_ru jsonb := $json$[
    {
      "alt": "Поиск на yerkir-real.com: фильтры слева и карточка у каждой квартиры с фото, ценой, районом и улицей.",
      "caption": "Yerkir Real Estate: поиск на публичном сайте."
    },
    {
      "alt": "Торговый экран клиентского портала: свечной график BTC/USD, показатели маржи счёта сверху и форма ордера с плечом 10x и маржой, которая для него нужна.",
      "caption": "Nova Prism: торговый экран на тестовом счёте с заполненными данными."
    },
    {
      "alt": "История CMS сравнивает версию 46 с версией 47: порядок секций /about до и после и добавленные секции, на английском и на русском.",
      "caption": "norav.dev: две опубликованные версии, сравнение по секциям."
    },
    {
      "alt": "Yerevan Hood ночью под дождём: Даво и трое врагов в круге света фонаря на улице Конда.",
      "caption": "Yerevan Hood: ночной режим на улице Конда."
    },
    {
      "alt": "Ночной двор в Yerevan Hood: двор с гирляндами, фонтаном и беседкой в винограде, за ним Арарат; Даво против четырёх врагов.",
      "caption": "Yerevan Hood: Ночной двор, бесконечные волны во дворе."
    }
  ]$json$::jsonb;

  page uuid;
  entry jsonb;
  step bigint;
  found uuid;
begin
-- Content means a seeded or imported site, which always has a hero.
if not exists (select 1 from blocks where type = 'hero' and deleted_at is null) then
  return;
end if;

-- 1. /work/yerevan-hood ------------------------------------------------------
insert into pages (slug, status) values ('work/yerevan-hood', 'published')
on conflict (slug) do nothing;

update pages set seo = $json${
  "en": {
    "title": "Yerevan Hood — a street brawler that runs in the browser",
    "description": "A 2D beat-'em-up set in Kond, Yerevan, on PixiJS with no build step. AI-generated art (Google's image model), all sound synthesized in the browser, desktop with keyboard or gamepad."
  },
  "ru": {
    "title": "Yerevan Hood — уличный файтинг в браузере",
    "description": "2D-битэмап в ереванском Конде, на PixiJS без сборки. Арт сгенерирован ИИ (модель изображений Google), весь звук синтезируется в браузере, играть на компьютере с клавиатурой или геймпадом."
  }
}$json$::jsonb
 where slug = 'work/yerevan-hood' and deleted_at is null and (seo is null or seo = '{}'::jsonb);

select id into page from pages where slug = 'work/yerevan-hood' and deleted_at is null;
for entry, step in select value, ordinality from jsonb_array_elements(hood_page) with ordinality loop
  found := null;
  if entry ->> 'anchor' is not null then
    select id into found from blocks
     where page_id = page and type = entry ->> 'type' and anchor_id = entry ->> 'anchor' and deleted_at is null;
  else
    select id into found from blocks
     where page_id = page and type = entry ->> 'type' and deleted_at is null
     order by position
     limit 1;
  end if;

  if found is null then
    insert into blocks (page_id, type, position, anchor_id, settings, is_visible)
    values (page, entry ->> 'type', step * 1000, entry ->> 'anchor', entry -> 'settings', true)
    returning id into found;
    insert into block_translations (block_id, locale, content, status)
    values (found, 'en', entry -> 'en', 'ready'),
           (found, 'ru', entry -> 'ru', 'ready');
  end if;
end loop;

-- 2. The case-study lists on / and /work end with it; Nova Prism gets a screen --
with changed as (
  update block_translations t
     set content = jsonb_set(
           t.content,
           '{items}',
           coalesce((select jsonb_agg(
                          case when item ->> 'page' = 'work/nova-prism' and coalesce(item ->> 'image', '') = ''
                               then item || '{"image": "/assets/case-studies/nova-prism/trading-desktop-v2.webp"}'::jsonb
                               else item end
                          order by place)
                   from jsonb_array_elements(t.content -> 'items') with ordinality as listed (item, place)), '[]'::jsonb)
             || jsonb_build_array(jsonb_build_object('page', 'work/yerevan-hood', 'image', '/assets/case-studies/yerevan-hood/night-desktop-v1.webp'))
         )
    from blocks b
    join pages p on p.id = b.page_id
   where t.block_id = b.id
     and t.locale = 'en'
     and p.slug in ('home', 'work')
     and b.type = 'work_index'
     and b.anchor_id = 'case-studies'
     and b.deleted_at is null
     and jsonb_typeof(t.content -> 'items') = 'array'
     and not t.content -> 'items' @> '[{"page": "work/yerevan-hood"}]'::jsonb
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);

-- 3. /work's intro, where it still says what 0061 wrote --------------------------
with changed as (
  update block_translations t
     set content = t.content || case t.locale
           when 'en' then '{"title": "Five projects, four demos.", "body": "The case studies are products I built or helped build, and a game I build alone, with their decisions and numbers. The demos run in your browser, on sample data."}'::jsonb
           else '{"title": "Пять проектов, четыре демо.", "body": "Кейсы — продукты, которые я сделал сам или в команде, и игра, которую я делаю один, с решениями и цифрами. Демо работают в браузере, на тестовых данных."}'::jsonb
         end
    from blocks b
    join pages p on p.id = b.page_id
   where t.block_id = b.id
     and p.slug = 'work'
     and b.type = 'projects_intro'
     and b.deleted_at is null
     and t.content ->> 'title' in ('Four products, four demos.', 'Четыре продукта, четыре демо.')
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);

-- 4. /work's gallery: one screen of each project, while it still holds 0061's six -
with changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{images}', case t.locale when 'en' then gallery_en else gallery_ru end)
    from blocks b
    join pages p on p.id = b.page_id
    join block_translations en on en.block_id = b.id and en.locale = 'en'
   where t.block_id = b.id
     and t.locale in ('en', 'ru')
     and p.slug = 'work'
     and b.type = 'gallery'
     and b.anchor_id = 'screens'
     and b.deleted_at is null
     and jsonb_typeof(en.content -> 'images') = 'array'
     and jsonb_array_length(en.content -> 'images') = 6
     and en.content -> 'images' -> 0 ->> 'image' = '/assets/case-studies/nova-prism/trading-v1.webp'
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);

-- 5. /work's numbers: Yerkir's backend tests where Nova Prism's events were ---------
with changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{items,3}', case t.locale
           when 'en' then '{"value": "600+", "label": "backend tests", "source": "Yerkir Real Estate"}'::jsonb
           else '{"value": "600+", "label": "тестов бэкенда", "source": "Yerkir Real Estate"}'::jsonb
         end)
    from blocks b
    join pages p on p.id = b.page_id
    join block_translations en on en.block_id = b.id and en.locale = 'en'
   where t.block_id = b.id
     and t.locale in ('en', 'ru')
     and p.slug = 'work'
     and b.type = 'metrics'
     and b.anchor_id = 'in-numbers'
     and b.deleted_at is null
     and en.content -> 'items' -> 3 ->> 'label' = 'typed Socket.IO events'
     and jsonb_typeof(t.content -> 'items') = 'array'
     and jsonb_array_length(t.content -> 'items') > 3
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);

-- 6. /work's tools: PixiJS and Django where Socket.IO and Drizzle were --------------
with changed as (
  update block_translations t
     set content = jsonb_set(jsonb_set(t.content, '{tools,4}', case t.locale
           when 'en' then '{"mark": "Px", "name": "PixiJS", "note": "Yerevan Hood, with no build step"}'::jsonb
           else '{"note": "Yerevan Hood, без сборки"}'::jsonb
         end), '{tools,5}', case t.locale
           when 'en' then '{"mark": "Dj", "name": "Django", "note": "Yerkir''s API, with Celery and RabbitMQ"}'::jsonb
           else '{"note": "API Yerkir, с Celery и RabbitMQ"}'::jsonb
         end)
    from blocks b
    join pages p on p.id = b.page_id
    join block_translations en on en.block_id = b.id and en.locale = 'en'
   where t.block_id = b.id
     and t.locale in ('en', 'ru')
     and p.slug = 'work'
     and b.type = 'tool_stack'
     and b.anchor_id = 'built-with'
     and b.deleted_at is null
     and en.content -> 'tools' -> 4 ->> 'name' = 'Socket.IO'
     and en.content -> 'tools' -> 5 ->> 'name' = 'Drizzle'
     and jsonb_typeof(t.content -> 'tools') = 'array'
     and jsonb_array_length(t.content -> 'tools') > 5
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);

-- 7. /work/yerkir: the outcome no longer names where the CRM is served from --------
with changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{outcome}', to_jsonb(
           replace(replace(t.content ->> 'outcome', ' The CRM is served from Cloudflare Pages.', ''), ' CRM раздаётся с Cloudflare Pages.', '')))
    from blocks b
    join pages p on p.id = b.page_id
   where t.block_id = b.id
     and p.slug = 'work/yerkir'
     and b.type = 'case_study'
     and b.deleted_at is null
     and (position(' The CRM is served from Cloudflare Pages.' in t.content ->> 'outcome') > 0
       or position(' CRM раздаётся с Cloudflare Pages.' in t.content ->> 'outcome') > 0)
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);
end
$migration$;

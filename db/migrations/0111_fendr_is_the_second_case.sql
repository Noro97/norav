-- =============================================================================
-- norav CMS · 0111 · Fendr is the second case
--
-- Nothing here is live until a release publishes it. The owner asked on
-- 2026-12-28 for Fendr among the work, second after Yerkir, with five desktop
-- and five phone screenshots, saw the page and its screens in both languages, had
-- the data on the screens blurred, and said yes to publishing them.
--
--   1. /work/fendr is a new page: the case study of its two web apps, and the
--      ask. Its facts were read from the code on 2026-12-28 (docs/plan/facts.md).
--      The screens were taken from a copy of the code with no server behind it,
--      on made-up data, blurred, and the page says so. It claims nothing about the
--      backend or the deploys, and says the product isn't public yet.
--   2. The case-study lists on / and /work name it right after Yerkir.
--   3. /work's intro counts five projects and names it with the client work.
--   4. The counts the site already gave for Fendr are what the code holds now:
--      35 patterns, not 24, and 2300+ automated tests in place of 47 test files,
--      on the home page's design-system card, the timeline and the profile.
--
-- English rows hold the whole copy; Russian rows hold only what a translator
-- owns, with lists aligned to English by index. What changes goes up by a
-- version, and a translation that was ready is recorded as reviewed against the
-- English beside it.
--
-- Each change checks for what it replaces, so a second run changes nothing and
-- a field someone has edited since is kept. A database without the site's
-- pages is left as it was.
-- =============================================================================

do $migration$
declare
  fendr_page constant jsonb := $plan$[
    {
      "type": "case_study",
      "anchor": null,
      "settings": {},
      "en": {
        "sectionLabel": "Case study",
        "title": "Fendr",
        "format": "Contract, part-time",
        "description": "Two web apps for a car-help service in the US: the Partner Portal, where tow companies take requests, and the Admin Dashboard, where Fendr's staff run the service. React and TypeScript in one monorepo, on one design system.",
        "techStack": [
          {
            "name": "React"
          },
          {
            "name": "TypeScript"
          },
          {
            "name": "Vite"
          },
          {
            "name": "Turborepo"
          },
          {
            "name": "TanStack Query"
          },
          {
            "name": "React Router"
          },
          {
            "name": "Tailwind CSS"
          },
          {
            "name": "shadcn/ui"
          },
          {
            "name": "Storybook"
          },
          {
            "name": "Orval"
          },
          {
            "name": "Zod"
          },
          {
            "name": "Playwright"
          }
        ],
        "context": "Fendr is a car-help app that isn't out yet: tows, body-shop estimates and parts, under one case number. Since September 2026 I've worked on it part-time, on contract via TIRSoft LLC, as the frontend engineer for its two web apps. In the Partner Portal a tow company sets its prices, adds its drivers and takes tow requests. In the Admin Dashboard Fendr's staff check partners and drivers and follow every case. I set the monorepo up from scratch. The mobile app and the API are other people's work.",
        "problem": "A tow request goes to several operators at once and the first to accept gets it, so the list has to stay right without a refresh, on a dispatcher's desk or on a phone beside the truck. The two apps serve very different people and still have to look and behave like one product. And the screens can't wait for every endpoint, so the frontend has to move ahead of the API and notice the day an answer changes shape.",
        "diagram": "",
        "diagramCaption": "",
        "figures": [
          {
            "image": "/assets/case-studies/fendr/request-desktop-v1.webp",
            "video": "",
            "alt": "The Partner Portal's page for one tow request: the pickup, destination, vehicle and reason on the left; the quote, a price choice, a driver and Accept tow on the right.",
            "caption": "Partner Portal: a tow request, priced from the company's own rate card. The data on every screen is blurred.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/fendr/request-phone-v1.webp",
            "video": "",
            "alt": "The same request at phone width: the quote line by line, the price choice, the driver and the Accept tow button.",
            "caption": "",
            "portrait": true,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/fendr/home-desktop-v1.webp",
            "video": "",
            "alt": "The Partner Portal's home page: six tiles counting new requests, jobs awaiting the customer, jobs in progress, pending drivers, the amount due this week and overdue invoices.",
            "caption": "Partner Portal: what waits for a tow company this morning.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/fendr/home-phone-v1.webp",
            "video": "",
            "alt": "The same home page at phone width, the tiles in one column.",
            "caption": "",
            "portrait": true,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/fendr/rates-desktop-v1.webp",
            "video": "",
            "alt": "The rate cards page: a self-pay card with a hook-up fee, a per-mile rate and free miles, and below them extra services, each with a switch and a flat price.",
            "caption": "Partner Portal: the rate card every quote is computed from.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/fendr/rates-phone-v1.webp",
            "video": "",
            "alt": "The same rate card at phone width.",
            "caption": "",
            "portrait": true,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/fendr/case-desktop-v1.webp",
            "video": "",
            "alt": "One case in the Admin Dashboard: the customer and the vehicle, the tow with its operator, times and price, and the insurance claim with its number.",
            "caption": "Admin Dashboard: one case, with the customer, the tow and the insurance claim in one place.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/fendr/case-phone-v1.webp",
            "video": "",
            "alt": "The same case at phone width.",
            "caption": "",
            "portrait": true,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/fendr/estimate-desktop-v1.webp",
            "video": "",
            "alt": "An estimate request in the Admin Dashboard: what the customer sent about the damage, the shop they named, and the body shops' answers with prices and repair days.",
            "caption": "Admin Dashboard: a repair estimate request, and what the body shops answered.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/fendr/estimate-phone-v1.webp",
            "video": "",
            "alt": "The same estimate request at phone width.",
            "caption": "",
            "portrait": true,
            "autoplay": false
          }
        ],
        "decisions": [
          {
            "title": "One design system for both apps",
            "body": "35 components and 35 patterns, such as a rate card, a driver's row or an upload box, live in one package, and both apps are built from them. Each has its stories in Storybook, and every story is also a test: it has to render, do what it says and pass an axe accessibility check."
          },
          {
            "title": "The API's description is the source",
            "body": "Orval generates both clients from the API's OpenAPI documents: query hooks, Zod models and mocks for 157 operations. Every JSON answer is checked against its schema as it arrives. When the API changes shape, the error names the request, instead of a field going blank on a screen."
          },
          {
            "title": "Whole journeys, tested without a server",
            "body": "169 Playwright tests sign in, take a tow request, add a driver or correct a claim number against a stand-in for the API that keeps the session and the data in memory. They need no backend, so they run on any laptop. The screenshots on this page were taken the same way."
          },
          {
            "title": "Requests that refresh themselves",
            "body": "The open requests are read again every ten seconds while the page shows. A new one appears on top with a notice, and one another operator took leaves the list. The request's page says how long it stays open and how many others can see it. The cost: a request can show up to ten seconds late."
          },
          {
            "title": "The address holds the state",
            "body": "Filters, tabs, searches and page numbers live in the URL, through one small shared package. An admin can send a colleague the exact list they're looking at, and the back button returns to it. A mistyped value falls back to the default instead of breaking the page."
          }
        ],
        "metrics": [
          {
            "label": "web apps in one monorepo",
            "value": "2"
          },
          {
            "label": "shared components and patterns",
            "value": "70"
          },
          {
            "label": "API operations typed from OpenAPI",
            "value": "157"
          },
          {
            "label": "automated tests, 169 of them end to end",
            "value": "2300+"
          }
        ],
        "outcome": "Both apps are in development with the rest of the product, and Fendr isn't public yet: its site says it's coming soon. On 28 December 2026 the monorepo had 2,156 unit and component tests and 169 end-to-end ones.",
        "retro": "",
        "links": [
          {
            "label": "fendr.us",
            "href": "https://www.fendr.us"
          }
        ]
      },
      "ru": {
        "sectionLabel": "Кейс",
        "title": "Fendr",
        "format": "Контракт, part-time",
        "description": "Два веб-приложения для сервиса помощи с машиной в США: Partner Portal, где эвакуаторные компании принимают заявки, и Admin Dashboard, где сотрудники Fendr ведут сервис. React и TypeScript в одном монорепозитории, на одной дизайн-системе.",
        "context": "Fendr — приложение помощи с машиной, которое ещё не вышло: эвакуатор, оценка ремонта и запчасти под одним номером дела. С сентября 2026 года я работаю над ним part-time, по контракту через TIRSoft LLC, фронтенд-инженером двух его веб-приложений. В Partner Portal эвакуаторная компания задаёт цены, добавляет водителей и принимает заявки. В Admin Dashboard сотрудники Fendr проверяют партнёров и водителей и следят за каждым делом. Монорепозиторий я настроил с нуля. Мобильное приложение и API делают другие люди.",
        "problem": "Заявка на эвакуатор уходит сразу нескольким операторам, и достаётся тому, кто принял первым. Поэтому список должен быть верным без обновления страницы, и на столе диспетчера, и на телефоне рядом с машиной. Приложения нужны очень разным людям, но должны выглядеть и вести себя как один продукт. А экраны не могут ждать каждого эндпоинта, так что фронтенд должен идти впереди API и заметить день, когда ответ изменит форму.",
        "diagramCaption": "",
        "figures": [
          {
            "alt": "Страница одной заявки в Partner Portal: слева откуда, куда, машина и причина, справа расчёт, выбор цены, водитель и кнопка Accept tow.",
            "caption": "Partner Portal: заявка на эвакуатор с ценой по тарифам самой компании. Данные на всех экранах размыты."
          },
          {
            "alt": "Та же заявка на ширине телефона: расчёт по строкам, выбор цены, водитель и кнопка Accept tow.",
            "caption": ""
          },
          {
            "alt": "Главная Partner Portal: шесть плиток — новые заявки, ожидание клиента, заказы в работе, водители на проверке, сумма за неделю и просроченные счета.",
            "caption": "Partner Portal: что ждёт эвакуаторную компанию этим утром."
          },
          {
            "alt": "Та же главная на ширине телефона, плитки в один столбец.",
            "caption": ""
          },
          {
            "alt": "Страница тарифов: тариф Self-pay с ценой погрузки, ценой за милю и бесплатными милями, ниже доп. услуги с переключателем и ценой у каждой.",
            "caption": "Partner Portal: тариф, по которому считается каждая цена."
          },
          {
            "alt": "Тот же тариф на ширине телефона.",
            "caption": ""
          },
          {
            "alt": "Одно дело в Admin Dashboard: клиент и машина, эвакуация с оператором, временем и ценой, страховой случай с номером.",
            "caption": "Admin Dashboard: одно дело — клиент, эвакуация и страховой случай в одном месте."
          },
          {
            "alt": "То же дело на ширине телефона.",
            "caption": ""
          },
          {
            "alt": "Запрос оценки ремонта в Admin Dashboard: что клиент написал о повреждениях, названный им сервис и ответы кузовных сервисов с ценами и сроками.",
            "caption": "Admin Dashboard: запрос оценки ремонта и ответы кузовных сервисов."
          },
          {
            "alt": "Тот же запрос на ширине телефона.",
            "caption": ""
          }
        ],
        "decisions": [
          {
            "title": "Одна дизайн-система на оба приложения",
            "body": "35 компонентов и 35 паттернов — тариф, строка водителя, загрузка файла — живут в одном пакете, и оба приложения собраны из них. У каждого есть истории в Storybook, и каждая история — ещё и тест: она должна отрисоваться, сделать то, что обещает, и пройти проверку доступности axe."
          },
          {
            "title": "Источник — описание API",
            "body": "Orval генерирует оба клиента из OpenAPI-документов: хуки запросов, модели Zod и моки для 157 операций. Каждый JSON-ответ сверяется со своей схемой, как только приходит. Если API изменил форму ответа, ошибка называет запрос, а не прячется за пустым полем на экране."
          },
          {
            "title": "Целые сценарии, проверенные без сервера",
            "body": "169 тестов Playwright входят в систему, принимают заявку, добавляют водителя или исправляют номер страхового случая — на подставном API, который держит сессию и данные в памяти. Бэкенд им не нужен, поэтому они идут на любом ноутбуке. Так же сняты и экраны на этой странице."
          },
          {
            "title": "Заявки обновляются сами",
            "body": "Открытые заявки перечитываются каждые десять секунд, пока страница на экране. Новая появляется сверху с уведомлением, а та, которую взял другой оператор, уходит из списка. На странице заявки видно, сколько она ещё открыта и сколько других операторов её видят. Цена: заявка может появиться с опозданием до десяти секунд."
          },
          {
            "title": "Состояние хранит адрес",
            "body": "Фильтры, вкладки, поиск и номера страниц живут в URL, через один небольшой общий пакет. Админ может отправить коллеге ровно тот список, на который смотрит, а кнопка «Назад» возвращает к нему. Значение с опечаткой заменяется обычным и не ломает страницу."
          }
        ],
        "metrics": [
          {
            "label": "веб-приложения в одном монорепозитории"
          },
          {
            "label": "общих компонентов и паттернов"
          },
          {
            "label": "операций API с типами из OpenAPI"
          },
          {
            "label": "автотестов, из них 169 end-to-end"
          }
        ],
        "outcome": "Оба приложения в разработке вместе с остальным продуктом, и Fendr ещё не открыт для всех: на его сайте написано «Coming soon». На 28 декабря 2026 года в монорепозитории 2 156 юнит- и компонентных тестов и 169 end-to-end.",
        "retro": "",
        "links": [
          {
            "label": "fendr.us"
          }
        ]
      }
    },
    {
      "type": "cta_banner",
      "anchor": "fendr-cta",
      "settings": {
        "tone": "raised",
        "primaryHref": "/contact",
        "secondaryHref": "/cv"
      },
      "en": {
        "backdrop": "Hello",
        "title": "Hiring a fullstack engineer?",
        "body": "Write a line about the team and the problem. Email reaches me fastest.",
        "primaryLabel": "Get in touch",
        "secondaryLabel": "Download the CV (PDF)"
      },
      "ru": {
        "backdrop": "Привет",
        "title": "Ищете fullstack-инженера?",
        "body": "Напишите пару строк о команде и задаче. Быстрее всего я отвечаю на почту.",
        "primaryLabel": "Написать мне",
        "secondaryLabel": "Скачать CV (PDF, на английском)"
      }
    }
  ]$plan$;

  listing constant jsonb := $json${
    "en": {
      "title": "Fendr — two web apps for a car-help service",
      "description": "The Partner Portal and the Admin Dashboard of a US car-help service: React and TypeScript in one monorepo, one design system, and API clients generated from OpenAPI.",
      "ogImage": "/assets/share/fendr-v1.jpg",
      "ogImageAlt": "The Partner Portal's page for one tow request: the pickup, destination, vehicle and reason on the left; the quote, a price choice, a driver and Accept tow on the right."
    },
    "ru": {
      "title": "Fendr — два веб-приложения для помощи с машиной",
      "description": "Partner Portal и Admin Dashboard сервиса помощи с машиной в США: React и TypeScript в одном монорепозитории, одна дизайн-система и клиенты API, сгенерированные из OpenAPI.",
      "ogImage": "/assets/share/fendr-v1.jpg",
      "ogImageAlt": "Страница одной заявки в Partner Portal: слева откуда, куда, машина и причина, справа расчёт, выбор цены, водитель и кнопка Accept tow."
    }
  }$json$;

  -- What the site says of Fendr now, and what it will say.
  counts constant jsonb := $json$[
    ["Fendr: 35 components, 24 patterns", "Fendr: 35 components, 35 patterns"],
    ["Fendr: 35 компонентов, 24 паттерна", "Fendr: 35 компонентов, 35 паттернов"],
    ["esign system of 35 components and 24 patterns", "esign system of 35 components and 35 patterns"],
    ["Дизайн-система из 35 компонентов и 24 паттернов", "Дизайн-система из 35 компонентов и 35 паттернов"],
    ["\"47 test files\"", "\"2300+ automated tests\""],
    ["\"47 тестовых файлов\"", "\"2300+ автотестов\""]
  ]$json$;

  page uuid;
  entry jsonb;
  step bigint;
  found uuid;
  change jsonb;
  ids uuid[];
  touched uuid[] := '{}';
  jobs uuid[] := '{}';
begin
-- Content means a seeded or imported site, which always has a hero.
if not exists (select 1 from blocks where type = 'hero' and deleted_at is null) then
  return;
end if;

-- 1. /work/fendr ---------------------------------------------------------------
insert into pages (slug, status, seo) values ('work/fendr', 'published', listing)
on conflict (slug) do nothing;

select id into page from pages where slug = 'work/fendr' and deleted_at is null;
-- In the Trash, by someone's choice: nothing may name a page that isn't there.
if page is null then
  return;
end if;
if not exists (select 1 from blocks where page_id = page) then
  for entry, step in select value, ordinality from jsonb_array_elements(fendr_page) with ordinality loop
    insert into blocks (page_id, type, position, anchor_id, settings, is_visible)
    values (page, entry ->> 'type', step * 1000, entry ->> 'anchor', entry -> 'settings', true)
    returning id into found;
    insert into block_translations (block_id, locale, content, status)
    values (found, 'en', entry -> 'en', 'ready'),
           (found, 'ru', entry -> 'ru', 'ready');
    insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at)
    values ('block', found::text, 'ru', entry -> 'en', now());
  end loop;
  insert into translation_reviews (unit_type, unit_id, locale, status, source, reviewed_at)
  select 'seo', page::text, 'ru', 'ready', seo -> 'en', now()
    from pages
   where id = page and seo ? 'en'
  on conflict (unit_type, unit_id, locale) do nothing;
end if;

-- 2. The case-study lists: right after Yerkir ------------------------------------
with changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{items}', (
           select jsonb_agg(put.item order by put.place)
             from (
               select item, place::numeric as place
                 from jsonb_array_elements(t.content -> 'items') with ordinality as listed (item, place)
               union all
               select '{"page": "work/fendr", "image": "/assets/case-studies/fendr/request-desktop-v1.webp"}'::jsonb, place + 0.5
                 from jsonb_array_elements(t.content -> 'items') with ordinality as listed (item, place)
                where item ->> 'page' = 'work/yerkir'
             ) as put))
    from blocks b
    join pages p on p.id = b.page_id
   where t.block_id = b.id
     and t.locale = 'en'
     and p.slug in ('home', 'work')
     and p.deleted_at is null
     and b.type = 'work_index'
     and b.anchor_id = 'case-studies'
     and b.deleted_at is null
     and t.content -> 'items' @> '[{"page": "work/yerkir"}]'
     and not t.content -> 'items' @> '[{"page": "work/fendr"}]'
  returning t.block_id
)
select array_agg(distinct block_id) into ids from changed;
touched := touched || coalesce(ids, '{}');

-- 3. /work's intro ------------------------------------------------------------------
with changed as (
  update block_translations t
     set content = t.content || case t.locale
           when 'en' then '{"title": "Five projects.", "body": "The client work comes first: Yerkir, Fendr and Nova Prism. After it, two projects of my own: this site, and a browser game I make with friends."}'::jsonb
           else '{"title": "Пять проектов.", "body": "Сначала коммерческие проекты: Yerkir, Fendr и Nova Prism. За ними два моих: этот сайт и браузерная игра, которую я делаю с друзьями."}'::jsonb
         end
    from blocks b
    join pages p on p.id = b.page_id
   where t.block_id = b.id
     and p.slug = 'work'
     and p.deleted_at is null
     and b.type = 'projects_intro'
     and b.deleted_at is null
     and (t.content ->> 'title', t.content ->> 'body') in (
       ('Four projects.', 'The client work comes first: Yerkir and Nova Prism. After it, two projects of my own: this site, and a browser game I make with friends.'),
       ('Четыре проекта.', 'Сначала коммерческие проекты: Yerkir и Nova Prism. За ними два моих: этот сайт и браузерная игра, которую я делаю с друзьями.'))
  returning t.block_id
)
select array_agg(distinct block_id) into ids from changed;
touched := touched || coalesce(ids, '{}');

-- 4. The counts ------------------------------------------------------------------------
for change in select value from jsonb_array_elements(counts) loop
  with changed as (
    update block_translations t
       set content = replace(t.content::text, change ->> 0, change ->> 1)::jsonb
      from blocks b
      join pages p on p.id = b.page_id
     where t.block_id = b.id
       and p.slug = 'home'
       and p.deleted_at is null
       and b.deleted_at is null
       and position(change ->> 0 in t.content::text) > 0
    returning t.block_id
  )
  select array_agg(distinct block_id) into ids from changed;
  touched := touched || coalesce(ids, '{}');

  with changed as (
    update entry_translations t
       set data = replace(t.data::text, change ->> 0, change ->> 1)::jsonb
      from entries e
     where t.entry_id = e.id
       and e.collection = 'experience'
       and e.slug = 'fendr'
       and e.deleted_at is null
       and position(change ->> 0 in t.data::text) > 0
    returning t.entry_id
  )
  select array_agg(distinct entry_id) into ids from changed;
  jobs := jobs || coalesce(ids, '{}');

  update settings
     set value = jsonb_set(value, '{roles}', (
           select jsonb_agg(case when role ->> 'company' = 'Fendr (via TIRSoft LLC)'
                                 then replace(role::text, change ->> 0, change ->> 1)::jsonb else role end order by place)
             from jsonb_array_elements(value -> 'roles') with ordinality as listed (role, place)))
   where key = 'profile'
     and exists (
       select 1 from jsonb_array_elements(value -> 'roles') as listed (role)
        where role ->> 'company' = 'Fendr (via TIRSoft LLC)'
          and position(change ->> 0 in role::text) > 0);
end loop;

update blocks set version = version + 1 where id = any (touched);
update entries set version = version + 1 where id = any (jobs);

insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at)
select 'block', ru.block_id::text, ru.locale, en.content, now()
  from block_translations ru
  join block_translations en on en.block_id = ru.block_id and en.locale = 'en'
 where ru.locale = 'ru'
   and ru.status = 'ready'
   and ru.block_id = any (touched)
union all
select 'entry', ru.entry_id::text, ru.locale, en.data, now()
  from entry_translations ru
  join entry_translations en on en.entry_id = ru.entry_id and en.locale = 'en'
 where ru.locale = 'ru'
   and ru.status = 'ready'
   and ru.entry_id = any (jobs)
on conflict (unit_type, unit_id, locale) do update
   set source = excluded.source, reviewed_at = excluded.reviewed_at, reviewed_by = null;
end
$migration$;

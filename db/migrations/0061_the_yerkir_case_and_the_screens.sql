-- =============================================================================
-- norav CMS · 0061 · The Yerkir case and the screens
--
-- Nothing here is live until a release publishes it, and the owner reviews it
-- on the finished pages first (G3, D23).
--
-- The owner's stage of 2026-12-14:
--
--   1. /work/yerkir is a new page: the Yerkir Real Estate case study, how a
--      change reaches production there, and the ask. Its numbers were counted
--      in the backend's code on 2026-12-14 (docs/plan/facts.md).
--   2. The case-study lists on / and /work start with it, and /work's intro
--      and gallery name it. The lists show a chosen picture for Yerkir and for
--      norav.dev, whose first figure is now the site's own home page.
--   3. norav.dev and Nova Prism show their screens as desktop and phone pairs,
--      1440 and 375 px, taken at 2x. Nova Prism gains a walkthrough clip, and
--      norav.dev links to its code. The files are in the site's public folder,
--      as every case study's are (S6).
--   4. /about: the Yerkir role in the experience collection, second, the
--      profile's roles and skills, and a sentence in the backend answer.
--
-- English rows hold the whole copy; Russian rows hold only what a translator
-- owns, as the CMS keeps them, with lists aligned to English by index. Every
-- block that changes gets its version up by one, so an editor holding it from
-- before gets a conflict rather than writing it back.
--
-- Each change checks for what it replaces, so a second run changes nothing and
-- a field someone has edited since is kept. A database without the site's
-- pages, like the one the schema tests build before their fixtures, is left as
-- it was.
-- =============================================================================

do $migration$
declare
  yerkir_page jsonb := $plan$[
    {
      "type": "case_study",
      "anchor": null,
      "settings": {},
      "en": {
        "sectionLabel": "Case study",
        "title": "Yerkir Real Estate",
        "description": "Three connected products for a real-estate agency in Yerevan: the public site at yerkir-real.com, a CRM for the agency's staff, and the Django REST API under both, with a sync to Bitrix24. In Armenian, Russian and English, and in production.",
        "techStack": [
          { "name": "Django" },
          { "name": "Django REST Framework" },
          { "name": "PostgreSQL" },
          { "name": "Celery" },
          { "name": "RabbitMQ" },
          { "name": "Bitrix24 API" },
          { "name": "Next.js" },
          { "name": "React" },
          { "name": "Vite" },
          { "name": "Tailwind CSS" },
          { "name": "Docker" },
          { "name": "Cloudflare" }
        ],
        "context": "Yerkir is a real-estate agency in Yerevan that sells and rents out apartments, houses, land and commercial property. Since December 2024 I've worked with it on contract, as a full-stack and DevOps engineer in a small team. There are three products. The public site lists the agency's estates for sale and for rent, with a search, a map and a page for each. The CRM is where brokers and managers keep estates, buyers and contracts; it is for staff only, behind a login. Under both runs one Django REST API, which also keeps the agency's Bitrix24 portal in step. In the team, I led the Bitrix24 sync, the backend's tests and checks, the deploys, backups and alerts, the site's move to Next 16 and the CRM's port.",
        "problem": "The CRM holds the estates and Bitrix24 holds the deals and the buyers, so the two have to agree within minutes, both ways, with nobody copying by hand. Three products in three languages come from a small team, on servers the team runs itself rather than on a platform that deploys for it. So a deploy has to be routine, a broken one has to stop before production, and a bad night, a failed backup or a sync that stopped, has to be noticed by morning.",
        "diagram": "",
        "diagramCaption": "",
        "figures": [
          {
            "image": "/assets/case-studies/yerkir/home-desktop-v1.webp",
            "video": "",
            "alt": "yerkir-real.com's home page in English: the agency's menu, and one search across apartments, commercial property, land and houses, for sale or for rent.",
            "caption": "The home page: one search for every kind of estate, for sale or for rent.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/yerkir/home-phone-v1.webp",
            "video": "",
            "alt": "The same home page at phone width, with the search form first.",
            "caption": "",
            "portrait": true,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/yerkir/search-desktop-v1.webp",
            "video": "",
            "alt": "Apartments for sale: filters on the left, and cards with a photo, the price, the district and street, the building type, the floor and the rooms.",
            "caption": "Search, with the filters on the left and a card for each estate.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/yerkir/search-phone-v1.webp",
            "video": "",
            "alt": "The search results at phone width: one estate card to a row, under a button that opens the filters.",
            "caption": "",
            "portrait": true,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/yerkir/estate-desktop-v1.webp",
            "video": "",
            "alt": "An estate's page: a two-room apartment for sale in Arabkir, with a photo gallery, and the price, building type, floor, rooms and area beside it.",
            "caption": "An estate's page: its photos, its facts and a button to request a showing.",
            "portrait": false,
            "autoplay": false
          },
          {
            "image": "/assets/case-studies/yerkir/estate-phone-v1.webp",
            "video": "",
            "alt": "The same estate page at phone width: the gallery first, the facts under it.",
            "caption": "",
            "portrait": true,
            "autoplay": false
          }
        ],
        "decisions": [
          {
            "title": "A gate before every deploy",
            "body": "Nothing reaches the testing server until the checks pass: flake8, ruff and mypy, Django's own system check, a check that no model change is missing its migration, and the whole test suite. Production is a separate deploy, started by hand and only from main, so what runs there has run on testing first."
          },
          {
            "title": "The servers never pull from GitHub",
            "body": "CI packs the code it checked and copies it to the server, where the containers are rebuilt. The servers hold no GitHub credentials, so there is no key on them that could read the repository or write to it."
          },
          {
            "title": "Backups that prove they restore",
            "body": "Every night the database is dumped, its rows counted and the file checksummed. Then the dump is restored into a throwaway container and compared: every table has to be there, with its rows. Thirty days are kept. A failure sends an email, and so does silence: a day without a backup reporting in is an alert too."
          },
          {
            "title": "Bitrix24 sync on a queue, with an alarm",
            "body": "Celery workers on RabbitMQ pull new deals from Bitrix24 every two minutes and push estate changes every fifteen. If an hour goes by without a successful sync, the admins get an email, as they do for server errors and failed tasks."
          },
          {
            "title": "Real data stays on the servers",
            "body": "The testing server runs on a copy of production, so one command replaces the people in it, staff, customers, leads and owners' contacts, with fake names, phones and emails derived from each row's id. Prices, addresses and relations stay, so the CRM behaves as it does in production. The command refuses to run against production, and the script that copies the testing database to a laptop refuses a copy that hasn't been through it."
          },
          {
            "title": "Port each app, don't stop it",
            "body": "The site moved to Next.js 16 and React 19 while it stayed live. The CRM, a Create React App with Redux, is being rebuilt beside the old one on Vite, React 19, Tailwind 4 and TanStack Router and Query. The new one runs on the testing server while the old one serves the staff."
          }
        ],
        "outcome": "All three products are in production, with a testing server beside it. The site and the API run in containers behind Cloudflare: the API with its workers and scheduler, PostgreSQL, RabbitMQ and nginx. The CRM is served from Cloudflare Pages. On 14 December 2026 the backend had 619 tests in 68 files, over 41 models and 32 migrations. The new CRM is on the testing server, and replaces the old one once it covers what the staff use.",
        "metrics": [
          { "label": "products on one API", "value": "3" },
          { "label": "languages: Armenian, Russian, English", "value": "3" },
          { "label": "backend tests", "value": "600+" },
          { "label": "minutes between Bitrix24 deal syncs", "value": "2" }
        ],
        "retro": "",
        "links": [
          { "label": "yerkir-real.com", "href": "https://yerkir-real.com" }
        ]
      },
      "ru": {
        "sectionLabel": "Кейс",
        "title": "Yerkir Real Estate",
        "description": "Три связанных продукта для агентства недвижимости в Ереване: публичный сайт yerkir-real.com, CRM для сотрудников агентства и Django REST API под ними, с синхронизацией с Bitrix24. На армянском, русском и английском, и в продакшене.",
        "context": "Yerkir — агентство недвижимости в Ереване: продаёт и сдаёт квартиры, дома, участки и коммерческие помещения. С декабря 2024 года я работаю с ним по контракту, full-stack и DevOps-инженером в небольшой команде. Продуктов три. Публичный сайт показывает объекты агентства на продажу и в аренду: поиск, карта и страница у каждого объекта. В CRM брокеры и менеджеры ведут объекты, покупателей и договоры; она только для сотрудников, за логином. Под обоими работает один Django REST API, который ещё и держит портал Bitrix24 в согласии с CRM. В команде я вёл синхронизацию с Bitrix24, тесты и проверки бэкенда, деплои, бэкапы и оповещения, переезд сайта на Next 16 и перенос CRM.",
        "problem": "Объекты живут в CRM, а сделки и покупатели — в Bitrix24, так что эти две системы должны сходиться за минуты, в обе стороны, без ручного копирования. Три продукта на трёх языках делает небольшая команда, на серверах, которые она обслуживает сама, а не на платформе, которая деплоит за неё. Поэтому деплой должен быть рутиной, сломанный — останавливаться до продакшена, а плохая ночь, упавший бэкап или вставшая синхронизация, — замечаться к утру.",
        "diagramCaption": "",
        "figures": [
          {
            "alt": "Главная страница yerkir-real.com на английском: меню агентства и один поиск по квартирам, коммерческим помещениям, участкам и домам, на продажу или в аренду.",
            "caption": "Главная: один поиск по любым объектам, на продажу или в аренду."
          },
          {
            "alt": "Та же главная на ширине телефона, с формой поиска первой.",
            "caption": ""
          },
          {
            "alt": "Квартиры на продажу: фильтры слева и карточки с фото, ценой, районом и улицей, типом дома, этажом и числом комнат.",
            "caption": "Поиск: фильтры слева, карточка у каждого объекта."
          },
          {
            "alt": "Результаты поиска на ширине телефона: по одной карточке в ряд, под кнопкой, которая открывает фильтры.",
            "caption": ""
          },
          {
            "alt": "Страница объекта: двухкомнатная квартира на продажу в Арабкире, галерея фото, а рядом цена, тип дома, этаж, комнаты и площадь.",
            "caption": "Страница объекта: фото, факты и кнопка, чтобы записаться на показ."
          },
          {
            "alt": "Та же страница объекта на ширине телефона: сначала галерея, под ней факты.",
            "caption": ""
          }
        ],
        "decisions": [
          {
            "title": "Проверки перед каждым деплоем",
            "body": "Ничего не попадает на тестовый сервер, пока не пройдут проверки: flake8, ruff и mypy, системная проверка Django, проверка, что ни одно изменение модели не осталось без миграции, и весь набор тестов. Продакшен — отдельный деплой, который запускают вручную и только из main, так что там работает только то, что уже работало на тестовом."
          },
          {
            "title": "Серверы никогда не ходят в GitHub",
            "body": "CI упаковывает проверенный код и копирует его на сервер, где пересобираются контейнеры. На серверах нет доступа к GitHub, так что на них нет ключа, которым можно прочитать репозиторий или записать в него."
          },
          {
            "title": "Бэкапы, которые доказывают, что восстанавливаются",
            "body": "Каждую ночь базу выгружают, считают строки и контрольную сумму файла. Потом дамп восстанавливают в одноразовый контейнер и сравнивают: каждая таблица должна быть на месте, со своими строками. Хранятся тридцать дней. Сбой отправляет письмо, и тишина тоже: сутки без отчёта о бэкапе — это тоже тревога."
          },
          {
            "title": "Синхронизация с Bitrix24 через очередь, с тревогой",
            "body": "Воркеры Celery на RabbitMQ забирают новые сделки из Bitrix24 каждые две минуты и отправляют изменения объектов каждые пятнадцать. Если за час не прошло ни одной успешной синхронизации, админам приходит письмо, как и при ошибках сервера и упавших задачах."
          },
          {
            "title": "Настоящие данные остаются на серверах",
            "body": "Тестовый сервер работает на копии продакшена, поэтому одна команда заменяет в ней людей — сотрудников, клиентов, заявки и контакты владельцев — на выдуманные имена, телефоны и почты, выведенные из id строки. Цены, адреса и связи остаются, так что CRM ведёт себя как на продакшене. Команда отказывается работать на продакшене, а скрипт, который копирует тестовую базу на ноутбук, отказывается брать копию, которая через неё не прошла."
          },
          {
            "title": "Переносить приложение, не останавливая его",
            "body": "Сайт переехал на Next.js 16 и React 19, не уходя из продакшена. CRM на Create React App с Redux пересобирается рядом со старой, на Vite, React 19, Tailwind 4 и TanStack Router и Query. Новая работает на тестовом сервере, пока старая обслуживает сотрудников."
          }
        ],
        "outcome": "Все три продукта в продакшене, рядом с ним — тестовый сервер. Сайт и API работают в контейнерах за Cloudflare: API со своими воркерами и планировщиком, PostgreSQL, RabbitMQ и nginx. CRM раздаётся с Cloudflare Pages. На 14 декабря 2026 года в бэкенде было 619 тестов в 68 файлах, на 41 модель и 32 миграции. Новая CRM на тестовом сервере и заменит старую, когда покроет всё, чем пользуются сотрудники.",
        "metrics": [
          { "label": "продукта на одном API" },
          { "label": "языка: армянский, русский, английский" },
          { "label": "тестов бэкенда" },
          { "label": "минуты между синхронизациями сделок" }
        ],
        "retro": "",
        "links": [
          { "label": "yerkir-real.com" }
        ]
      }
    },
    {
      "type": "process",
      "anchor": "release",
      "settings": {},
      "en": {
        "title": "How a change reaches production.",
        "intro": "",
        "steps": [
          { "title": "Checks", "body": "Linters, type checks, Django's system check, the migration check and the whole test suite run on every push to testing." },
          { "title": "Testing", "body": "Only a green run deploys, to the testing server, which runs on an anonymized copy of production." },
          { "title": "Production", "body": "Started by hand, from main only, once the change has run on testing." },
          { "title": "Backup", "body": "Every night a dump of the database, with its row counts and a checksum." },
          { "title": "Restore check", "body": "The dump is restored into a throwaway container and compared. An email goes out if it fails, or if no backup arrives." }
        ]
      },
      "ru": {
        "title": "Как изменение доходит до продакшена.",
        "intro": "",
        "steps": [
          { "title": "Проверки", "body": "Линтеры, проверка типов, системная проверка Django, проверка миграций и весь набор тестов — на каждый пуш в testing." },
          { "title": "Тестовый сервер", "body": "Деплоит только зелёный прогон — на тестовый сервер, который работает на обезличенной копии продакшена." },
          { "title": "Продакшен", "body": "Запускается вручную, только из main, после того как изменение поработало на тестовом." },
          { "title": "Бэкап", "body": "Каждую ночь — дамп базы, с числом строк и контрольной суммой." },
          { "title": "Проверка восстановления", "body": "Дамп восстанавливают в одноразовый контейнер и сравнивают. Если не вышло или бэкап не пришёл, уходит письмо." }
        ]
      }
    },
    {
      "type": "cta_banner",
      "anchor": "yerkir-cta",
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

  norav_figures jsonb := $json$[
    {
      "image": "/assets/case-studies/norav/home-desktop-v1.webp",
      "video": "",
      "alt": "norav.dev's home page at 1440 px: the name in large type, the headline and the open-to-work line on the left, the portrait on the right.",
      "caption": "The site: every route prerendered from the published snapshot.",
      "portrait": false,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/norav/home-phone-v1.webp",
      "video": "",
      "alt": "The same home page at phone width.",
      "caption": "",
      "portrait": true,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/norav/editor-desktop-v1.webp",
      "video": "",
      "alt": "The CMS editor on this case study: the page's sections on the left, and the case study's form with its eyebrow, heading and summary, under English and Russian tabs.",
      "caption": "The CMS: each section is a form, checked against the block schema the site renders.",
      "portrait": false,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/norav/editor-phone-v1.webp",
      "video": "",
      "alt": "The case study's form in the CMS at phone width.",
      "caption": "",
      "portrait": true,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/norav/compare-desktop-v1.webp",
      "video": "",
      "alt": "The CMS history comparing version 46 with version 47: /about's order of sections before and after, and the sections added, in English and in Russian.",
      "caption": "History: any two published versions, compared section by section.",
      "portrait": false,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/norav/compare-phone-v1.webp",
      "video": "",
      "alt": "The comparison of two versions at phone width.",
      "caption": "",
      "portrait": true,
      "autoplay": false
    }
  ]$json$::jsonb;

  norav_figures_ru jsonb := $json$[
    {
      "alt": "Главная norav.dev на 1440 px: имя крупным шрифтом, заголовок и строка о поиске работы слева, портрет справа.",
      "caption": "Сайт: каждая страница заранее отрисована из опубликованного снапшота."
    },
    { "alt": "Та же главная на ширине телефона.", "caption": "" },
    {
      "alt": "Редактор CMS на этом кейсе: секции страницы слева и форма кейса с надзаголовком, заголовком и описанием, под вкладками EN и RU.",
      "caption": "CMS: каждая секция — форма, которую проверяет та же схема блока, по которой рисует сайт."
    },
    { "alt": "Форма кейса в CMS на ширине телефона.", "caption": "" },
    {
      "alt": "История CMS сравнивает версию 46 с версией 47: порядок секций /about до и после и добавленные секции, на английском и на русском.",
      "caption": "История: любые две опубликованные версии, сравнение по секциям."
    },
    { "alt": "Сравнение двух версий на ширине телефона.", "caption": "" }
  ]$json$::jsonb;

  norav_links jsonb := $json$[
    { "label": "norav.dev", "href": "https://norav.dev" },
    { "label": "The code on GitHub", "href": "https://github.com/Noro97/norav" },
    { "label": "Writing: why this site bakes its content into the build", "href": "/writing/baked-content" }
  ]$json$::jsonb;

  norav_links_ru jsonb := $json$[
    { "label": "norav.dev" },
    { "label": "Код на GitHub" },
    { "label": "Заметка: почему этот сайт запекает контент (англ.)" }
  ]$json$::jsonb;

  nova_figures jsonb := $json$[
    {
      "image": "/assets/case-studies/nova-prism/landing-desktop-v2.webp",
      "video": "",
      "alt": "Nova Prism's landing page: the headline \"Five markets. One account.\" beside a panel of five prices, over a scrolling ticker.",
      "caption": "The landing site. A local run, with simulated prices.",
      "portrait": false,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/nova-prism/landing-phone-v2.webp",
      "video": "",
      "alt": "The landing page at phone width: the headline, the two buttons, and three of the prices under them.",
      "caption": "",
      "portrait": true,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/nova-prism/trading-desktop-v2.webp",
      "video": "",
      "alt": "The client portal's trading screen: a BTC/USD candle chart, the account's margin figures across the top, and an order form at 10x leverage showing the margin it needs.",
      "caption": "The trading screen, on a seeded sample account.",
      "portrait": false,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/nova-prism/trading-phone-v2.webp",
      "video": "",
      "alt": "The trading screen at phone width: the margin figures, the BTC/USD price, and Short and Long buttons over the tab bar.",
      "caption": "",
      "portrait": true,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/nova-prism/dashboard-desktop-v1.webp",
      "video": "",
      "alt": "The client dashboard: balance, deposits and withdrawals, equity, floating and closed P/L, an equity curve and the win rate of closed trades.",
      "caption": "The dashboard of the same sample account.",
      "portrait": false,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/nova-prism/dashboard-phone-v1.webp",
      "video": "",
      "alt": "The dashboard at phone width: the balance, equity, and the open positions with the margin level.",
      "caption": "",
      "portrait": true,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/nova-prism/walkthrough-poster-v1.webp",
      "video": "/assets/case-studies/nova-prism/walkthrough-v1.mp4",
      "alt": "Fifteen seconds in the client portal: from the dashboard to the trading screen, where the order amount is set to 25% and then 50% of the most the account can open, and on to the portfolio.",
      "caption": "A walk through the portal, on simulated prices.",
      "portrait": false,
      "autoplay": false
    },
    {
      "image": "/assets/case-studies/nova-prism/positions-poster-v1.webp",
      "video": "/assets/case-studies/nova-prism/positions-v1.mp4",
      "alt": "The portfolio over ten seconds: equity, floating P/L, margin level and the P/L of two open positions change as each price tick arrives.",
      "caption": "Ten seconds of ticks. Equity, P/L and margin level move with every one.",
      "portrait": false,
      "autoplay": true
    }
  ]$json$::jsonb;

  nova_figures_ru jsonb := $json$[
    {
      "alt": "Лендинг Nova Prism: заголовок «Five markets. One account.» рядом с панелью из пяти цен, над бегущей строкой котировок.",
      "caption": "Лендинг. Локальный запуск со смоделированными ценами."
    },
    { "alt": "Лендинг на ширине телефона: заголовок, две кнопки и три цены под ними.", "caption": "" },
    {
      "alt": "Торговый экран клиентского портала: свечной график BTC/USD, показатели маржи счёта сверху и форма ордера с плечом 10x и маржой, которая для него нужна.",
      "caption": "Торговый экран на тестовом счёте с заполненными данными."
    },
    { "alt": "Торговый экран на ширине телефона: показатели маржи, цена BTC/USD и кнопки Short и Long над панелью вкладок.", "caption": "" },
    {
      "alt": "Дашборд клиента: баланс, пополнения и выводы, эквити, плавающий и закрытый P/L, кривая эквити и доля прибыльных сделок.",
      "caption": "Дашборд того же тестового счёта."
    },
    { "alt": "Дашборд на ширине телефона: баланс, эквити и открытые позиции с уровнем маржи.", "caption": "" },
    {
      "alt": "Пятнадцать секунд в клиентском портале: с дашборда на торговый экран, где сумма ордера ставится на 25%, затем на 50% от максимума счёта, и дальше в портфель.",
      "caption": "Прогулка по порталу, на смоделированных ценах."
    },
    {
      "alt": "Портфель за десять секунд: эквити, плавающий P/L, уровень маржи и P/L двух открытых позиций меняются с каждым новым тиком цены.",
      "caption": "Десять секунд тиков. Эквити, P/L и уровень маржи меняются с каждым."
    }
  ]$json$::jsonb;

  gallery_more jsonb := $json$[
    {
      "image": "/assets/case-studies/yerkir/search-desktop-v1.webp",
      "alt": "yerkir-real.com's search: filters on the left, and a card for each apartment with its photo, price, district and street.",
      "caption": "Yerkir Real Estate: the public site's search.",
      "href": "/work/yerkir"
    },
    {
      "image": "/assets/case-studies/yerkir/estate-desktop-v1.webp",
      "alt": "An estate's page on yerkir-real.com: a photo gallery, with the price, building type, floor, rooms and area beside it.",
      "caption": "Yerkir Real Estate: a page for each estate.",
      "href": "/work/yerkir"
    }
  ]$json$::jsonb;

  gallery_more_ru jsonb := $json$[
    {
      "alt": "Поиск на yerkir-real.com: фильтры слева и карточка у каждой квартиры с фото, ценой, районом и улицей.",
      "caption": "Yerkir Real Estate: поиск на публичном сайте."
    },
    {
      "alt": "Страница объекта на yerkir-real.com: галерея фото, а рядом цена, тип дома, этаж, комнаты и площадь.",
      "caption": "Yerkir Real Estate: у каждого объекта своя страница."
    }
  ]$json$::jsonb;

  yerkir_role jsonb := $json${
    "role": "Full-stack and DevOps Engineer",
    "company": "Yerkir Real Estate",
    "dates": "Dec 2024 – Present",
    "type": "Contract",
    "highlights": [
      { "text": "Three connected products for a real-estate agency in Yerevan: the public site, a staff CRM and a Django REST API with a Bitrix24 sync, in Armenian, Russian and English" },
      { "text": "A CI gate before every deploy, with 600+ backend tests, and production deployed by hand from main" },
      { "text": "Deploys that leave the servers without GitHub credentials, and containers behind Cloudflare" },
      { "text": "Nightly backups with an automatic restore check, and an alarm when the Bitrix24 sync stops" },
      { "text": "The site moved to Next.js 16 and React 19; the CRM being ported to Vite, React 19 and Tailwind 4" }
    ]
  }$json$::jsonb;

  old_backend text := 'Node.js, NestJS, Fastify, Hono, REST, GraphQL, OpenAPI, WebSockets, SSE, PostgreSQL, Drizzle, Supabase (Edge Functions, RLS, pgmq), Better Auth, Inngest';
  new_backend text := 'Node.js, NestJS, Fastify, Hono, Python, Django, Django REST Framework, Celery, RabbitMQ, REST, GraphQL, OpenAPI, WebSockets, SSE, PostgreSQL, Drizzle, Supabase (Edge Functions, RLS, pgmq), Better Auth, Inngest, Bitrix24 API';
  old_infra text := 'Docker, Vercel, Cloudflare Workers, GitHub Actions, Turborepo, Vitest, Playwright, MSW';
  new_infra text := 'Docker, nginx, Cloudflare (Pages, R2, proxy), Cloudflare Workers, Vercel, GitHub Actions, Linux servers with systemd, backups with restore checks, Turborepo, Vitest, Playwright, MSW';

  page uuid;
  entry jsonb;
  step bigint;
  found uuid;
  yerkir_entry uuid;
begin
-- Content means a seeded or imported site, which always has a hero.
if not exists (select 1 from blocks where type = 'hero' and deleted_at is null) then
  return;
end if;

-- 1. /work/yerkir ------------------------------------------------------------
insert into pages (slug, status) values ('work/yerkir', 'published')
on conflict (slug) do nothing;

update pages set seo = $json${
  "en": {
    "title": "Yerkir Real Estate — a site, a CRM and the API under them",
    "description": "Three connected products for a real-estate agency in Yerevan: the public site, a staff CRM and a Django REST API with a Bitrix24 sync, in three languages."
  },
  "ru": {
    "title": "Yerkir Real Estate — сайт, CRM и API под ними",
    "description": "Три связанных продукта для агентства недвижимости в Ереване: публичный сайт, CRM для сотрудников и Django REST API с синхронизацией с Bitrix24, на трёх языках."
  }
}$json$::jsonb
 where slug = 'work/yerkir' and (seo is null or seo = '{}'::jsonb);

select id into page from pages where slug = 'work/yerkir';
for entry, step in select value, ordinality from jsonb_array_elements(yerkir_page) with ordinality loop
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

-- 2. The case-study lists on / and /work, Yerkir first, with chosen pictures ---
with changed as (
  update block_translations t
     set content = jsonb_set(
           t.content,
           '{items}',
           jsonb_build_array(jsonb_build_object('page', 'work/yerkir', 'image', '/assets/case-studies/yerkir/estate-desktop-v1.webp'))
             || coalesce((select jsonb_agg(
                          case when item ->> 'page' = 'work/norav' and coalesce(item ->> 'image', '') = ''
                               then item || '{"image": "/assets/case-studies/norav/editor-desktop-v1.webp"}'::jsonb
                               else item end
                          order by place)
                   from jsonb_array_elements(t.content -> 'items') with ordinality as listed (item, place)), '[]'::jsonb)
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
     and not t.content -> 'items' @> '[{"page": "work/yerkir"}]'::jsonb
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);

-- /work's intro, and the lists' heading, where they still say what they said.
with changed as (
  update block_translations t
     set content = t.content || case t.locale
           when 'en' then '{"title": "Four products, four demos.", "body": "The case studies are products I built or helped build, with their decisions and numbers. The demos run in your browser, on sample data."}'::jsonb
           else '{"title": "Четыре продукта, четыре демо.", "body": "Кейсы — продукты, которые я сделал сам или вместе с командой, с решениями и цифрами. Демо работают в вашем браузере, на тестовых данных."}'::jsonb
         end
    from blocks b
    join pages p on p.id = b.page_id
   where t.block_id = b.id
     and p.slug = 'work'
     and b.type = 'projects_intro'
     and b.deleted_at is null
     and t.content ->> 'title' in ('Three products, four demos.', 'Три продукта, четыре демо.')
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);

with changed as (
  update block_translations t
     set content = t.content || case t.locale
           when 'en' then '{"title": "Products, from the screen to the server."}'::jsonb
           else '{"title": "Продукты: от экрана до сервера."}'::jsonb
         end
    from blocks b
    join pages p on p.id = b.page_id
   where t.block_id = b.id
     and p.slug in ('home', 'work')
     and b.type = 'work_index'
     and b.anchor_id = 'case-studies'
     and b.deleted_at is null
     and t.content ->> 'title' in ('Products I built, end to end.', 'Продукты, которые я сделал от начала до конца.')
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);

-- /work's gallery: two screens from Yerkir at the end, in both languages, while
-- the two lists still line up.
with changed as (
  update block_translations t
     set content = jsonb_set(t.content, '{images}', t.content -> 'images' || case t.locale when 'en' then gallery_more else gallery_more_ru end)
    from blocks b
    join pages p on p.id = b.page_id
    join block_translations en on en.block_id = b.id and en.locale = 'en'
    left join block_translations ru on ru.block_id = b.id and ru.locale = 'ru'
   where t.block_id = b.id
     and t.locale in ('en', 'ru')
     and p.slug = 'work'
     and b.type = 'gallery'
     and b.anchor_id = 'screens'
     and b.deleted_at is null
     and jsonb_typeof(en.content -> 'images') = 'array'
     and not en.content -> 'images' @> '[{"href": "/work/yerkir"}]'::jsonb
     and (ru.block_id is null
          or (jsonb_typeof(ru.content -> 'images') = 'array'
              and jsonb_array_length(ru.content -> 'images') = jsonb_array_length(en.content -> 'images')))
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);

-- 3. norav.dev and Nova Prism as desktop and phone pairs ------------------------
with changed as (
  update block_translations t
     set content = t.content || case t.locale
           when 'en' then jsonb_build_object('figures', norav_figures, 'links', norav_links)
           else jsonb_build_object('figures', norav_figures_ru, 'links', norav_links_ru)
         end
    from blocks b
    join pages p on p.id = b.page_id
    join block_translations en on en.block_id = b.id and en.locale = 'en'
   where t.block_id = b.id
     and p.slug = 'work/norav'
     and b.type = 'case_study'
     and b.deleted_at is null
     and jsonb_array_length(en.content -> 'figures') = 1
     and en.content -> 'figures' -> 0 ->> 'image' = '/assets/case-studies/norav/validation-v1.webp'
     and jsonb_array_length(coalesce(en.content -> 'links', '[]'::jsonb)) <= 1
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);

with changed as (
  update block_translations t
     set content = t.content || jsonb_build_object('figures', case t.locale when 'en' then nova_figures else nova_figures_ru end)
    from blocks b
    join pages p on p.id = b.page_id
    join block_translations en on en.block_id = b.id and en.locale = 'en'
   where t.block_id = b.id
     and p.slug = 'work/nova-prism'
     and b.type = 'case_study'
     and b.deleted_at is null
     and en.content -> 'figures' -> 0 ->> 'image' = '/assets/case-studies/nova-prism/landing-v1.webp'
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from changed);

-- 4. /about: the role, the profile, the backend answer --------------------------
insert into entries (collection, slug, position, is_visible, data)
values ('experience', 'yerkir', 500, true, $json${
  "start": "2024-12",
  "stack": [
    { "name": "Python" },
    { "name": "Django" },
    { "name": "PostgreSQL" },
    { "name": "Celery" },
    { "name": "RabbitMQ" },
    { "name": "Next.js" },
    { "name": "React" },
    { "name": "Docker" },
    { "name": "Cloudflare" }
  ],
  "image": ""
}$json$::jsonb)
on conflict (collection, slug) where deleted_at is null do nothing
returning id into yerkir_entry;

if yerkir_entry is not null then
  insert into entry_translations (entry_id, locale, data, status)
  values (yerkir_entry, 'en', $json${
    "role": "Full-stack and DevOps Engineer",
    "company": "Yerkir Real Estate",
    "type": "Contract",
    "period": "Dec 2024 — Present",
    "description": "Three connected products for a real-estate agency in Yerevan: the public site, a staff CRM and a Django REST API with a Bitrix24 sync.",
    "achievements": [
      { "text": "A CI gate before every deploy, with 600+ backend tests, and production deployed by hand from main" },
      { "text": "Deploys that leave the servers without GitHub credentials, and containers behind Cloudflare" },
      { "text": "Nightly backups with an automatic restore check, and an alarm when the Bitrix24 sync stops" },
      { "text": "The site moved to Next.js 16 and React 19; the CRM being ported to Vite, React 19 and Tailwind 4" }
    ]
  }$json$::jsonb, 'ready'),
  (yerkir_entry, 'ru', $json${
    "role": "Full-stack и DevOps-инженер",
    "company": "Yerkir Real Estate",
    "type": "Контракт",
    "period": "дек 2024 — сейчас",
    "description": "Три связанных продукта для агентства недвижимости в Ереване: публичный сайт, CRM для сотрудников и Django REST API с синхронизацией с Bitrix24.",
    "achievements": [
      { "text": "Проверки в CI перед каждым деплоем, 600+ тестов бэкенда, продакшен деплоится вручную из main" },
      { "text": "Деплои, после которых на серверах не остаётся доступа к GitHub, и контейнеры за Cloudflare" },
      { "text": "Ночные бэкапы с автоматической проверкой восстановления и тревога, когда встаёт синхронизация с Bitrix24" },
      { "text": "Сайт переехал на Next.js 16 и React 19; CRM переносится на Vite, React 19 и Tailwind 4" }
    ]
  }$json$::jsonb, 'ready');
end if;

update settings
   set value = jsonb_set(
         value,
         '{roles}',
         (select jsonb_agg(role order by place)
            from (select role, place::numeric as place
                    from jsonb_array_elements(value -> 'roles') with ordinality as listed (role, place)
                  union all
                  select yerkir_role, 1.5) as roles)
       ),
       updated_at = now()
 where key = 'profile'
   and jsonb_typeof(value -> 'roles') = 'array'
   and not value -> 'roles' @> '[{"company": "Yerkir Real Estate"}]'::jsonb;

update settings
   set value = jsonb_set(
         value,
         '{skills}',
         (select jsonb_agg(
                   case
                     when skill ->> 'group' = 'Backend and data' and skill ->> 'items' = old_backend
                       then skill || jsonb_build_object('items', new_backend)
                     when skill ->> 'group' = 'Infrastructure and testing' and skill ->> 'items' = old_infra
                       then skill || jsonb_build_object('group', 'Infrastructure, DevOps and testing', 'items', new_infra)
                     else skill
                   end
                   order by place)
            from jsonb_array_elements(value -> 'skills') with ordinality as listed (skill, place))
       ),
       updated_at = now()
 where key = 'profile'
   and jsonb_typeof(value -> 'skills') = 'array'
   and (value -> 'skills' @> jsonb_build_array(jsonb_build_object('items', old_backend))
        or value -> 'skills' @> jsonb_build_array(jsonb_build_object('items', old_infra)));

with answered as (
  update block_translations t
     set content = jsonb_set(
           t.content,
           '{items,2,a}',
           to_jsonb(case t.locale
             when 'en' then replace(t.content #>> '{items,2,a}', 'Enough to own it. ',
               'Enough to own it. At Yerkir Real Estate I work on a Django REST API with a Bitrix24 sync, and on the servers, deploys and backups under it. ')
             else replace(t.content #>> '{items,2,a}', 'Достаточно, чтобы за него отвечать. ',
               'Достаточно, чтобы за него отвечать. В Yerkir Real Estate я работаю над Django REST API с синхронизацией с Bitrix24 и над серверами, деплоями и бэкапами под ним. ')
           end)
         )
    from blocks b
    join pages p on p.id = b.page_id
   where t.block_id = b.id
     and p.slug = 'about'
     and b.type = 'kit_faq'
     and b.anchor_id = 'questions'
     and b.deleted_at is null
     and t.content #>> '{items,2,a}' not like '%Yerkir%'
     and (t.content #>> '{items,2,a}' like 'Enough to own it. %'
          or t.content #>> '{items,2,a}' like 'Достаточно, чтобы за него отвечать. %')
  returning t.block_id
)
update blocks set version = version + 1 where id in (select distinct block_id from answered);
end
$migration$;

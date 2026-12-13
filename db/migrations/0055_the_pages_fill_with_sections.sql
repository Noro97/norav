-- =============================================================================
-- norav CMS · 0055 · The pages fill with sections
--
-- Written as a draft. Nothing here is live until a release publishes it.
--
-- S33 (owner, 2026-12-14): the pages read as empty, and the sections the owner
-- added to the CMS were deleted rather than placed. They are back, rebuilt in
-- comp B, and this places them, with words from docs/plan/facts.md and from
-- the published case studies. The owner approved the words on 2026-12-14 (G3):
--
--   home         the tools' ribbon under the hero; what I do under the numbers
--   /work        an intro with the trading screen, screens from the work, the
--                work in numbers, what the case studies are built with, the ask
--   /work/proof  how a set gets judged, the ask
--   /work/nova-prism  the ask
--   /work/norav  the five release steps, the site and the CMS side by side,
--                the ask
--   /about       at a glance, numbers from each role, the ask
--   /contact     the open-to-work line, the time zone and the languages
--
-- The plan below lists each page's blocks in the order they end in. An entry
-- with words is a new block, written in English and in Russian, where the
-- Russian row holds every word a translator owns, as the CMS keeps it. An entry
-- without is a block already on the page, found by its type and anchor (or, with
-- no anchor, the first of its type), and only moved. Every block it places or
-- moves sits at 1000 times its place in the list; one that moves gets its
-- version up by one, so an editor holding it from before gets a conflict.
--
-- A second run changes nothing: a block with the planned type and anchor is left
-- with whatever words it has, and positions already right aren't touched. A
-- page that doesn't exist is skipped, and so is a block it should move but
-- can't find. A hidden block, which the plan doesn't name, keeps its position.
-- =============================================================================

do $migration$
declare
  plan jsonb := $plan${
  "home": [
    {
      "type": "hero",
      "anchor": "hero"
    },
    {
      "type": "tech_marquee",
      "anchor": "tools",
      "settings": {},
      "en": {
        "label": "Tools I work with",
        "items": [
          {
            "name": "TypeScript"
          },
          {
            "name": "React 19"
          },
          {
            "name": "Next.js"
          },
          {
            "name": "Node.js"
          },
          {
            "name": "PostgreSQL"
          },
          {
            "name": "NestJS"
          },
          {
            "name": "Fastify"
          },
          {
            "name": "Supabase"
          },
          {
            "name": "Drizzle"
          },
          {
            "name": "GraphQL"
          },
          {
            "name": "Vite"
          },
          {
            "name": "Tailwind CSS"
          },
          {
            "name": "TanStack Query"
          },
          {
            "name": "WebSockets"
          },
          {
            "name": "Docker"
          },
          {
            "name": "Vercel"
          },
          {
            "name": "Turborepo"
          },
          {
            "name": "Vitest"
          },
          {
            "name": "Playwright"
          },
          {
            "name": "Cloudflare Workers"
          }
        ]
      },
      "ru": {
        "label": "Инструменты, с которыми я работаю"
      }
    },
    {
      "type": "work_index",
      "anchor": "case-studies"
    },
    {
      "type": "impact_strip",
      "anchor": null
    },
    {
      "type": "capabilities",
      "anchor": "what-i-do",
      "settings": {},
      "en": {
        "title": "What I do.",
        "intro": "",
        "cards": [
          {
            "icon": "layers",
            "title": "Design systems",
            "body": "Component libraries that many teams build on, and the tests that keep them stable.",
            "proof": "MTS Web Services: 200+ components, 15+ teams · Fendr: 35 components, 24 patterns"
          },
          {
            "icon": "database",
            "title": "Backends and data",
            "body": "Postgres schemas with row-level security, job queues and typed API contracts.",
            "proof": "Proof App: 40+ tables, 70+ migrations, 16 Edge Functions · Nova Prism: 70 REST operations"
          },
          {
            "icon": "gauge",
            "title": "Performance",
            "body": "First paint, bundle size and the requests behind a screen, measured before and after.",
            "proof": "Vizogen: LCP 4.1s → 1.3s · TIRSoft: LCP 3.5s → 1.1s · Appfox: bundle −62%"
          },
          {
            "icon": "users",
            "title": "Teams and delivery",
            "body": "Leading frontend work, mentoring, and the workflows a team ships with.",
            "proof": "TIRSoft: mentored 5 developers, 2 promoted to senior · Vizogen: team-wide AI-assisted workflows"
          }
        ]
      },
      "ru": {
        "title": "Что я делаю.",
        "intro": "",
        "cards": [
          {
            "title": "Дизайн-системы",
            "body": "Библиотеки компонентов, на которых строят многие команды, и тесты, которые держат их стабильными.",
            "proof": "MTS Web Services: 200+ компонентов, 15+ команд · Fendr: 35 компонентов, 24 паттерна"
          },
          {
            "title": "Бэкенд и данные",
            "body": "Схемы Postgres с row-level security, очереди задач и типизированные API-контракты.",
            "proof": "Proof App: 40+ таблиц, 70+ миграций, 16 Edge Functions · Nova Prism: 70 REST-операций"
          },
          {
            "title": "Производительность",
            "body": "Первая отрисовка, размер бандла и запросы за экраном, с замерами до и после.",
            "proof": "Vizogen: LCP 4,1 с → 1,3 с · TIRSoft: LCP 3,5 с → 1,1 с · Appfox: бандл −62%"
          },
          {
            "title": "Команда и поставка",
            "body": "Веду фронтенд, менторю и выстраиваю процессы, с которыми команда выпускает продукт.",
            "proof": "TIRSoft: 5 разработчиков под моим менторством, 2 стали senior · Vizogen: AI-воркфлоу для всей команды"
          }
        ]
      }
    },
    {
      "type": "experience",
      "anchor": "career"
    },
    {
      "type": "contact_cta",
      "anchor": null
    }
  ],
  "work": [
    {
      "type": "projects_intro",
      "anchor": "work-intro",
      "settings": {
        "image": "/assets/case-studies/nova-prism/trading-v1.webp",
        "linkHref": "/work#demos"
      },
      "en": {
        "title": "Three products, four demos.",
        "body": "The case studies are products I built end to end, with their decisions and numbers. The demos run in your browser, on sample data.",
        "imageAlt": "Nova Prism's trading screen: a BTC/USD candle chart, the account's margin figures across the top, and an order form at 10x leverage.",
        "linkLabel": "Four demos you can run in the browser"
      },
      "ru": {
        "title": "Три продукта, четыре демо.",
        "body": "Кейсы — продукты, которые я сделал от начала до конца, с решениями и цифрами. Демо работают в вашем браузере, на тестовых данных.",
        "imageAlt": "Торговый экран Nova Prism: свечной график BTC/USD, показатели маржи счёта сверху и форма ордера с плечом 10x.",
        "linkLabel": "Четыре демо, которые работают прямо в браузере"
      }
    },
    {
      "type": "work_index",
      "anchor": "case-studies"
    },
    {
      "type": "gallery",
      "anchor": "screens",
      "settings": {
        "layout": "strip"
      },
      "en": {
        "title": "Screens from the work.",
        "intro": "",
        "images": [
          {
            "image": "/assets/case-studies/nova-prism/trading-v1.webp",
            "alt": "The client portal's trading screen: a BTC/USD candle chart, the account's margin figures across the top, and an order form at 10x leverage showing the margin it needs.",
            "caption": "Nova Prism: the trading screen, on a seeded sample account.",
            "href": "/work/nova-prism"
          },
          {
            "image": "/assets/case-studies/nova-prism/landing-v1.webp",
            "alt": "Nova Prism's landing page: the headline \"Five markets. One account.\" beside a panel of five prices, over a scrolling ticker.",
            "caption": "Nova Prism: the landing site, with simulated prices.",
            "href": "/work/nova-prism"
          },
          {
            "image": "/assets/case-studies/nova-prism/positions-poster-v1.webp",
            "alt": "The portfolio: equity, floating P/L, margin level and the P/L of two open positions.",
            "caption": "Nova Prism: equity, P/L and margin level move with every tick.",
            "href": "/work/nova-prism"
          },
          {
            "image": "/assets/case-studies/norav/validation-v1.webp",
            "alt": "The CMS editor open on this case study. Above the form, \"Validation failed\" names one field, translations.en.decisions.3.body, as too short.",
            "caption": "norav.dev: the CMS refusing to save a decision with no reasoning.",
            "href": "/work/norav"
          }
        ]
      },
      "ru": {
        "title": "Экраны из работ.",
        "intro": "",
        "images": [
          {
            "alt": "Торговый экран клиентского портала: свечной график BTC/USD, показатели маржи счёта сверху и форма ордера с плечом 10x и маржой, которая для него нужна.",
            "caption": "Nova Prism: торговый экран на тестовом счёте с заполненными данными."
          },
          {
            "alt": "Лендинг Nova Prism: заголовок «Five markets. One account.» рядом с панелью из пяти цен, над бегущей строкой котировок.",
            "caption": "Nova Prism: лендинг со смоделированными ценами."
          },
          {
            "alt": "Портфель: эквити, плавающий P/L, уровень маржи и P/L двух открытых позиций.",
            "caption": "Nova Prism: эквити, P/L и уровень маржи меняются с каждым тиком."
          },
          {
            "alt": "Редактор CMS открыт на этом кейсе. Над формой «Validation failed» называет одно поле, translations.en.decisions.3.body, как слишком короткое.",
            "caption": "norav.dev: CMS отказывается сохранять решение без обоснования."
          }
        ]
      }
    },
    {
      "type": "metrics",
      "anchor": "in-numbers",
      "settings": {},
      "en": {
        "title": "The work in numbers.",
        "intro": "",
        "items": [
          {
            "value": "40+",
            "label": "Postgres tables with row-level security",
            "source": "Proof App"
          },
          {
            "value": "16",
            "label": "Edge Functions, with 3 pgmq job queues",
            "source": "Proof App"
          },
          {
            "value": "70",
            "label": "REST operations in the contract, each called in a test",
            "source": "Nova Prism"
          },
          {
            "value": "25",
            "label": "typed Socket.IO events",
            "source": "Nova Prism"
          },
          {
            "value": "35+",
            "label": "SQL migrations, append-only",
            "source": "norav.dev"
          },
          {
            "value": "590+",
            "label": "automated tests: site, CMS and schema",
            "source": "norav.dev"
          }
        ]
      },
      "ru": {
        "title": "Работа в цифрах.",
        "intro": "",
        "items": [
          {
            "value": "40+",
            "label": "таблиц Postgres с row-level security",
            "source": "Proof App"
          },
          {
            "value": "16",
            "label": "Edge Functions и 3 очереди задач pgmq",
            "source": "Proof App"
          },
          {
            "value": "70",
            "label": "REST-операций в контракте, каждая вызывается в тесте",
            "source": "Nova Prism"
          },
          {
            "value": "25",
            "label": "типизированных событий Socket.IO",
            "source": "Nova Prism"
          },
          {
            "value": "35+",
            "label": "SQL-миграций, только добавлением",
            "source": "norav.dev"
          },
          {
            "value": "590+",
            "label": "автотестов: сайт, CMS и схема",
            "source": "norav.dev"
          }
        ]
      }
    },
    {
      "type": "work_index",
      "anchor": "demos"
    },
    {
      "type": "tool_stack",
      "anchor": "built-with",
      "settings": {},
      "en": {
        "title": "What the case studies are built with.",
        "intro": "",
        "tools": [
          {
            "mark": "Pg",
            "name": "PostgreSQL",
            "note": "Proof App's 40+ tables, and the CMS with no ORM"
          },
          {
            "mark": "Sb",
            "name": "Supabase",
            "note": "Edge Functions, row-level security and pgmq in Proof App"
          },
          {
            "mark": "Gm",
            "name": "Gemini 2.5 Flash",
            "note": "One pass judges reps, form and liveness"
          },
          {
            "mark": "Fy",
            "name": "Fastify",
            "note": "Nova Prism's API, validated against OpenAPI"
          },
          {
            "mark": "Io",
            "name": "Socket.IO",
            "note": "25 typed events in Nova Prism"
          },
          {
            "mark": "Dz",
            "name": "Drizzle",
            "note": "Nova Prism's data, on SQLite"
          },
          {
            "mark": "Nx",
            "name": "Next.js",
            "note": "The CMS behind this site"
          },
          {
            "mark": "Vi",
            "name": "Vite",
            "note": "This site, prerendered at build time"
          }
        ]
      },
      "ru": {
        "title": "На чём сделаны кейсы.",
        "intro": "",
        "tools": [
          {
            "note": "40+ таблиц Proof App и CMS без ORM"
          },
          {
            "note": "Edge Functions, row-level security и pgmq в Proof App"
          },
          {
            "note": "Один проход оценивает повторения, технику и liveness"
          },
          {
            "note": "API Nova Prism с проверкой по OpenAPI"
          },
          {
            "note": "25 типизированных событий в Nova Prism"
          },
          {
            "note": "Данные Nova Prism на SQLite"
          },
          {
            "note": "CMS этого сайта"
          },
          {
            "note": "Этот сайт, пререндеренный при сборке"
          }
        ]
      }
    },
    {
      "type": "cta_banner",
      "anchor": "work-cta",
      "settings": {
        "primaryHref": "/contact",
        "secondaryHref": "/cv",
        "tone": "coral"
      },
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
  ],
  "work/proof": [
    {
      "type": "proof",
      "anchor": "proof"
    },
    {
      "type": "case_study",
      "anchor": null
    },
    {
      "type": "process",
      "anchor": "judging",
      "settings": {},
      "en": {
        "title": "How a set gets judged.",
        "intro": "",
        "steps": [
          {
            "title": "Film the set",
            "body": "A random gesture at the start shows the clip is live, not a replay."
          },
          {
            "title": "Compress on the phone",
            "body": "FFmpeg.wasm turns the clip into 480p at one frame a second, aiming under 1 MB."
          },
          {
            "title": "Queue the job",
            "body": "The phone inserts a pending row, and a trigger puts a job on a pgmq queue."
          },
          {
            "title": "Judge with Gemini",
            "body": "A worker calls Gemini 2.5 Flash, which counts only the reps with acceptable form."
          },
          {
            "title": "Return the verdict",
            "body": "Over Realtime, with polling if that drops. Points are computed in the worker, never on the phone."
          }
        ]
      },
      "ru": {
        "title": "Как оценивается подход.",
        "intro": "",
        "steps": [
          {
            "title": "Снять подход",
            "body": "Случайный жест в начале показывает, что запись живая, а не повтор."
          },
          {
            "title": "Сжать на телефоне",
            "body": "FFmpeg.wasm переводит клип в 480p, один кадр в секунду, с целью уложиться в 1 МБ."
          },
          {
            "title": "Поставить в очередь",
            "body": "Телефон вставляет строку в статусе ожидания, а триггер ставит задачу в очередь pgmq."
          },
          {
            "title": "Оценить через Gemini",
            "body": "Воркер вызывает Gemini 2.5 Flash, и модель засчитывает только повторения с правильной техникой."
          },
          {
            "title": "Вернуть вердикт",
            "body": "Через Realtime, с опросом на случай обрыва. Очки считаются в воркере, никогда на телефоне."
          }
        ]
      }
    },
    {
      "type": "cta_banner",
      "anchor": "proof-cta",
      "settings": {
        "primaryHref": "/contact",
        "secondaryHref": "/cv",
        "tone": "raised"
      },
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
  ],
  "work/nova-prism": [
    {
      "type": "case_study",
      "anchor": null
    },
    {
      "type": "cta_banner",
      "anchor": "nova-prism-cta",
      "settings": {
        "primaryHref": "/contact",
        "secondaryHref": "/cv",
        "tone": "raised"
      },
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
  ],
  "work/norav": [
    {
      "type": "case_study",
      "anchor": null
    },
    {
      "type": "process",
      "anchor": "release",
      "settings": {},
      "en": {
        "title": "Every release, the same five steps.",
        "intro": "",
        "steps": [
          {
            "title": "Backup",
            "body": "A copy of the production database, taken before anything changes."
          },
          {
            "title": "Rehearsal",
            "body": "The migrations run first on a copy restored from that backup."
          },
          {
            "title": "Dry run",
            "body": "The release lists every change it would publish, and changes nothing."
          },
          {
            "title": "Release",
            "body": "The migrations and the publish, on production."
          },
          {
            "title": "Check",
            "body": "The health endpoint and the live pages confirm the new version."
          }
        ]
      },
      "ru": {
        "title": "Каждый релиз — одни и те же пять шагов.",
        "intro": "",
        "steps": [
          {
            "title": "Бэкап",
            "body": "Копия базы продакшена, снятая до любых изменений."
          },
          {
            "title": "Репетиция",
            "body": "Миграции сначала идут на копии, восстановленной из этого бэкапа."
          },
          {
            "title": "Пробный прогон",
            "body": "Релиз показывает каждое изменение, которое опубликует, и ничего не меняет."
          },
          {
            "title": "Релиз",
            "body": "Миграции и публикация на продакшене."
          },
          {
            "title": "Проверка",
            "body": "Health-эндпоинт и живые страницы подтверждают новую версию."
          }
        ]
      }
    },
    {
      "type": "compare_table",
      "anchor": "site-and-cms",
      "settings": {},
      "en": {
        "title": "Two deployables, one schema package.",
        "intro": "",
        "columnA": "Site",
        "columnB": "CMS",
        "yes": "Yes",
        "no": "No",
        "rows": [
          {
            "label": "Vite and React 19",
            "a": true,
            "b": false
          },
          {
            "label": "Next.js App Router",
            "a": false,
            "b": true
          },
          {
            "label": "Every route prerendered to HTML",
            "a": true,
            "b": false
          },
          {
            "label": "Reads PostgreSQL",
            "a": false,
            "b": true
          },
          {
            "label": "Checks every write against the block registry",
            "a": false,
            "b": true
          },
          {
            "label": "Uses the shared block schemas",
            "a": true,
            "b": true
          },
          {
            "label": "Deployed on Vercel",
            "a": true,
            "b": true
          }
        ]
      },
      "ru": {
        "title": "Два деплоя, один пакет схем.",
        "intro": "",
        "columnA": "Сайт",
        "columnB": "CMS",
        "yes": "Да",
        "no": "Нет",
        "rows": [
          {
            "label": "Vite и React 19"
          },
          {
            "label": "Next.js App Router"
          },
          {
            "label": "Каждый маршрут пререндерится в HTML"
          },
          {
            "label": "Читает PostgreSQL"
          },
          {
            "label": "Проверяет каждую запись по реестру блоков"
          },
          {
            "label": "Использует общие схемы блоков"
          },
          {
            "label": "Развёрнут на Vercel"
          }
        ]
      }
    },
    {
      "type": "cta_banner",
      "anchor": "norav-cta",
      "settings": {
        "primaryHref": "/contact",
        "secondaryHref": "/cv",
        "tone": "raised"
      },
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
  ],
  "about": [
    {
      "type": "about",
      "anchor": "about"
    },
    {
      "type": "bento_grid",
      "anchor": "at-a-glance",
      "settings": {},
      "en": {
        "title": "At a glance.",
        "intro": "",
        "tiles": [
          {
            "size": "large",
            "value": "8+",
            "title": "years of JavaScript and TypeScript",
            "body": "Since August 2018, from frontend developer to lead and founder.",
            "image": "",
            "href": "",
            "live": false
          },
          {
            "size": "wide",
            "value": "",
            "title": "Open to senior fullstack roles",
            "body": "At remote product companies in the EU and the US.",
            "image": "",
            "href": "/contact",
            "live": true
          },
          {
            "size": "small",
            "value": "UTC+4",
            "title": "Yerevan, Armenia",
            "body": "Remote, with EU and US hours overlapping.",
            "image": "",
            "href": "",
            "live": false
          },
          {
            "size": "small",
            "value": "3",
            "title": "languages",
            "body": "Armenian (native), Russian (fluent), English (professional).",
            "image": "",
            "href": "",
            "live": false
          },
          {
            "size": "wide",
            "value": "1",
            "title": "product built alone, to a closed beta",
            "body": "Proof App: the Mini App, the Postgres backend and 16 Edge Functions.",
            "image": "",
            "href": "/work/proof",
            "live": false
          },
          {
            "size": "wide",
            "value": "BSc",
            "title": "Computer Science",
            "body": "Armenian State University of Economics.",
            "image": "",
            "href": "",
            "live": false
          }
        ]
      },
      "ru": {
        "title": "Коротко.",
        "intro": "",
        "tiles": [
          {
            "value": "8+",
            "title": "лет на JavaScript и TypeScript",
            "body": "С августа 2018: от фронтенд-разработчика до лида и основателя."
          },
          {
            "value": "",
            "title": "Открыт к ролям senior fullstack",
            "body": "В удалённых продуктовых компаниях из EU и US."
          },
          {
            "value": "UTC+4",
            "title": "Ереван, Армения",
            "body": "Удалённо, мои часы пересекаются с EU и US."
          },
          {
            "value": "3",
            "title": "языка",
            "body": "Армянский (родной), русский (свободно), английский (профессионально)."
          },
          {
            "value": "1",
            "title": "продукт, сделанный в одиночку, до закрытой беты",
            "body": "Proof App: Mini App, бэкенд на Postgres и 16 Edge Functions."
          },
          {
            "value": "Бакалавр",
            "title": "Компьютерные науки",
            "body": "Армянский государственный экономический университет."
          }
        ]
      }
    },
    {
      "type": "metrics",
      "anchor": "by-role",
      "settings": {},
      "en": {
        "title": "Numbers from each role.",
        "intro": "",
        "items": [
          {
            "value": "200+",
            "label": "components in a design system used by 15+ teams",
            "source": "MTS Web Services"
          },
          {
            "value": "4.1s → 1.3s",
            "label": "LCP of a multi-tenant AI SaaS module",
            "source": "Vizogen"
          },
          {
            "value": "22% → 78%",
            "label": "unit-test coverage, in three months",
            "source": "Vizogen"
          },
          {
            "value": "−62%",
            "label": "bundle size of a high-load iGaming portal",
            "source": "Appfox"
          },
          {
            "value": "−68%",
            "label": "LCP on 3 flagship products, 3.5s to 1.1s",
            "source": "TIRSoft"
          },
          {
            "value": "5",
            "label": "developers mentored, 2 promoted to senior",
            "source": "TIRSoft"
          }
        ]
      },
      "ru": {
        "title": "Цифры по ролям.",
        "intro": "",
        "items": [
          {
            "value": "200+",
            "label": "компонентов в дизайн-системе, которой пользовались 15+ команд",
            "source": "MTS Web Services"
          },
          {
            "value": "4,1 с → 1,3 с",
            "label": "LCP мультитенантного AI SaaS-модуля",
            "source": "Vizogen"
          },
          {
            "value": "22% → 78%",
            "label": "покрытие юнит-тестами, за три месяца",
            "source": "Vizogen"
          },
          {
            "value": "−62%",
            "label": "размер бандла высоконагруженного iGaming-портала",
            "source": "Appfox"
          },
          {
            "value": "−68%",
            "label": "LCP на 3 флагманских продуктах, с 3,5 до 1,1 с",
            "source": "TIRSoft"
          },
          {
            "value": "5",
            "label": "разработчиков под моим менторством, 2 стали senior",
            "source": "TIRSoft"
          }
        ]
      }
    },
    {
      "type": "experience",
      "anchor": "experience"
    },
    {
      "type": "stack",
      "anchor": "stack"
    },
    {
      "type": "kit_faq",
      "anchor": "questions"
    },
    {
      "type": "cta_banner",
      "anchor": "about-cta",
      "settings": {
        "primaryHref": "/contact",
        "secondaryHref": "/cv",
        "tone": "coral"
      },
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
  ],
  "contact": [
    {
      "type": "contact_cta",
      "anchor": null
    },
    {
      "type": "bento_grid",
      "anchor": "reach",
      "settings": {},
      "en": {
        "title": "",
        "intro": "",
        "tiles": [
          {
            "size": "wide",
            "value": "",
            "title": "Open to senior fullstack roles",
            "body": "At remote product companies in the EU and the US.",
            "image": "",
            "href": "",
            "live": true
          },
          {
            "size": "small",
            "value": "UTC+4",
            "title": "Yerevan, Armenia",
            "body": "Remote, with EU and US hours overlapping.",
            "image": "",
            "href": "",
            "live": false
          },
          {
            "size": "small",
            "value": "3",
            "title": "languages",
            "body": "Armenian (native), Russian (fluent), English (professional).",
            "image": "",
            "href": "",
            "live": false
          }
        ]
      },
      "ru": {
        "title": "",
        "intro": "",
        "tiles": [
          {
            "value": "",
            "title": "Открыт к ролям senior fullstack",
            "body": "В удалённых продуктовых компаниях из EU и US."
          },
          {
            "value": "UTC+4",
            "title": "Ереван, Армения",
            "body": "Удалённо, мои часы пересекаются с EU и US."
          },
          {
            "value": "3",
            "title": "языка",
            "body": "Армянский (родной), русский (свободно), английский (профессионально)."
          }
        ]
      }
    }
  ]
}$plan$::jsonb;
  page_slug text;
  entries jsonb;
  page uuid;
  entry jsonb;
  place bigint;
  found uuid;
begin
for page_slug, entries in select key, value from jsonb_each(plan) loop
  select id into page from pages where slug = page_slug;
  continue when page is null;

  for entry, place in select value, ordinality from jsonb_array_elements(entries) with ordinality loop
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

    if found is null and entry ? 'en' then
      insert into blocks (page_id, type, position, anchor_id, settings, is_visible)
      values (page, entry ->> 'type', place * 1000, entry ->> 'anchor', entry -> 'settings', true)
      returning id into found;
      insert into block_translations (block_id, locale, content, status)
      values (found, 'en', entry -> 'en', 'ready'),
             (found, 'ru', entry -> 'ru', 'ready');
    end if;

    if found is not null then
      update blocks
         set position = place * 1000,
             version = version + 1
       where id = found
         and position <> place * 1000;
    end if;
  end loop;
end loop;
end
$migration$;

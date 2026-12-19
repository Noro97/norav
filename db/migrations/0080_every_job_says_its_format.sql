-- =============================================================================
-- norav CMS · 0080 · Every job says its format, and no title says Senior
--
-- Nothing here is live until a release publishes it. The owner asked on
-- 2026-12-19 for a site a recruiter reads in half a minute: the role, how each
-- job is arranged, and that the overlapping dates are honest.
--
--   1. The headline is "Fullstack Engineer" and the stack. "Senior" leaves every
--      section, listing, role and fact the site publishes, and the same words
--      in the Trash and on unpublished pages, so restoring one keeps it out.
--   2. The timeline opens with Yerkir, the main job, then Fendr and Nova Prism,
--      which is new here. Each of the three says its format and its load, and so
--      do MTS (full-time) and Vizogen (part-time). Yerkir began in December 2025,
--      not 2024, here and in its case study. Proof App is one line. The profile,
--      which the terminal prints, says the same.
--   3. Each case study says what it is: a contract, freelance, a personal
--      project, a game made with friends.
--   4. /work counts four projects, the client work first, and its numbers and
--      tools come from them rather than from Proof App, whose page is gone.
--   5. The hero, "What I do" and About's tiles cite Yerkir, Vizogen and Nova
--      Prism where they cited Proof App. About's second paragraph names the main
--      job, and Yerevan Hood no longer says the game is one person's.
--   6. The norav.dev case shows today's home page, whose picture has the new
--      headline.
--
-- A change looks for the words it replaces, so a field someone has edited since
-- is kept and a second run changes nothing. A block or an entry that changes
-- gets its version up by one, so an editor holding it from before gets a
-- conflict rather than writing it back.
-- =============================================================================

-- A section's, a listing's or a fact's JSON with the phrases below replaced.
-- `lang` picks the Russian wording where the two languages differ.
create or replace function pg_temp.reworded(doc jsonb, lang text) returns jsonb
language plpgsql immutable as $function$
declare
  -- [what it says, what it will say, the same in Russian when it differs], the longer phrase first.
  phrases constant jsonb := $json$[
    ["Senior Fullstack Engineer: TypeScript, React, Next.js, Node.js",
     "Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows",
     "Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI-воркфлоу"],
    ["Senior Fullstack Engineer", "Fullstack Engineer"],
    ["Senior Frontend Engineer", "Frontend Engineer"],
    ["senior fullstack role", "fullstack role"],
    ["senior fullstack engineer", "fullstack engineer"],
    ["2 promoted to senior", "2 promoted"],
    ["ролям senior fullstack", "fullstack-ролям"],
    ["роль senior fullstack", "fullstack-роль"],
    ["senior fullstack-инженера", "fullstack-инженера"],
    ["2 стали senior", "2 получили повышение"],

    ["In 2025 I founded Proof App and built it alone: the Telegram Mini App, a Postgres backend of 40+ tables with row-level security, 16 Edge Functions and the job queues behind them. It reached a closed beta. Now I work on two web apps at Fendr, from the monorepo up.",
     "My main job is Yerkir Real Estate, full-time on contract since December 2025. Since September 2026 I also work part-time at Fendr, on two web apps, and spend about 10 hours a week supporting Nova Prism, a freelance trading platform that has launched. In 2025 I founded Proof App and took it to a closed beta as its only engineer. It's on pause."],
    ["В 2025 году я основал Proof App и сделал его в одиночку: Telegram Mini App, бэкенд на Postgres из 40+ таблиц с row-level security, 16 Edge Functions и очереди задач за ними. Продукт дошёл до закрытой беты. Сейчас я делаю два веб-приложения в Fendr, начиная с монорепозитория.",
     "Моя основная работа — Yerkir Real Estate: full-time по контракту с декабря 2025 года. С сентября 2026 года я ещё работаю part-time в Fendr над двумя веб-приложениями и около 10 часов в неделю поддерживаю Nova Prism, торговую платформу на фрилансе, которая уже запущена. В 2025 году я основал Proof App и единственным инженером довёл его до закрытой беты. Сейчас он на паузе."],

    ["Since December 2024 I've worked with it on contract", "Since December 2025 I've worked with it on contract"],
    ["С декабря 2024 года я работаю с ним по контракту", "С декабря 2025 года я работаю с ним по контракту"],

    ["At Proof App I built the whole product alone, Postgres backend included.",
     "At Yerkir Real Estate I work on the public site, the CRM, the Django API and the deploys."],
    ["В Proof App я один сделал весь продукт, включая бэкенд на Postgres.",
     "В Yerkir Real Estate я работаю над публичным сайтом, CRM, API на Django и деплоями."],
    ["Proof App: 40+ tables, 70+ migrations, 16 Edge Functions · Nova Prism: 70 REST operations",
     "Yerkir: Celery and RabbitMQ, 600+ tests · Vizogen: schemas with row-level security · Nova Prism: 70 REST operations"],
    ["Proof App: 40+ таблиц, 70+ миграций, 16 Edge Functions · Nova Prism: 70 REST-операций",
     "Yerkir: Celery и RabbitMQ, 600+ тестов · Vizogen: схемы с row-level security · Nova Prism: 70 REST-операций"],
    ["product built alone, to a closed beta", "apps in one trading platform"],
    ["продукт, сделанный в одиночку, до закрытой беты", "приложения в одной торговой платформе"],
    ["Proof App: the Mini App, the Postgres backend and 16 Edge Functions.",
     "Nova Prism: a landing page, a client portal, a host panel and the API under them."],
    ["Proof App: Mini App, бэкенд на Postgres и 16 Edge Functions.",
     "Nova Prism: лендинг, клиентский портал, панель хоста и API под ними."],

    ["I've built it alone since June 2026.", "I've written its code since June 2026."],
    [", with nothing to install, from one person doing the code, the art direction and the sound.", ", with nothing to install."],
    ["Я делаю её один с июня 2026 года.", "Я пишу её код с июня 2026 года."],
    [", без установки, силами одного человека: код, арт-дирекшн и звук.", ", без установки."],

    ["/assets/case-studies/norav/home-desktop-v1.webp", "/assets/case-studies/norav/home-desktop-v2.webp"],
    ["/assets/case-studies/norav/home-phone-v1.webp", "/assets/case-studies/norav/home-phone-v2.webp"],
    ["/assets/share/norav-v1.jpg", "/assets/share/norav-v2.jpg"],
    ["norav.dev's home page at 1440 px: the name in large type, the headline and the open-to-work line on the left, the portrait on the right.",
     "norav.dev's home page at 1440 px: the name in large type, the headline and the open-to-work line on the left, a robot on the right."],
    ["Главная norav.dev на 1440 px: имя крупным шрифтом, заголовок и строка о поиске работы слева, портрет справа.",
     "Главная norav.dev на 1440 px: имя крупным шрифтом, заголовок и строка о поиске работы слева, робот справа."]
  ]$json$;
  phrase jsonb;
  words text := doc::text;
begin
  for phrase in select value from jsonb_array_elements(phrases) loop
    words := replace(words, phrase ->> 0, case when lang = 'ru' then coalesce(phrase ->> 2, phrase ->> 1) else phrase ->> 1 end);
  end loop;
  return words::jsonb;
end
$function$;

do $migration$
declare
  -- Fields a section gains or trades: {"page", "type", "anchor"}, and by language what it must hold now and what it gets.
  sections constant jsonb := $json$[
    {
      "page": "work/yerkir", "type": "case_study",
      "en": { "gets": { "format": "One-year contract, full-time" } },
      "ru": { "gets": { "format": "Контракт на год, full-time" } }
    },
    {
      "page": "work/nova-prism", "type": "case_study",
      "en": { "gets": { "format": "Freelance. Platform launched, now in support, ~10\u00a0h/week" } },
      "ru": { "gets": { "format": "Фриланс. Платформа запущена, сейчас техподдержка, ~10\u00a0ч/нед" } }
    },
    {
      "page": "work/norav", "type": "case_study",
      "en": { "gets": { "format": "Personal project" } },
      "ru": { "gets": { "format": "Личный проект" } }
    },
    {
      "page": "work/yerevan-hood", "type": "case_study",
      "en": { "gets": { "format": "My own mini-startup with friends, in my spare time" } },
      "ru": { "gets": { "format": "Собственный мини-стартап с друзьями, в свободное время" } }
    },
    {
      "page": "work", "type": "projects_intro", "anchor": "work-intro",
      "en": {
        "holds": { "title": "Five projects, four demos." },
        "gets": {
          "title": "Four projects, four demos.",
          "body": "The client work comes first: Yerkir and Nova Prism. After it, two projects of my own: this site, and a browser game I make with friends. The demos run in your browser, on sample data."
        }
      },
      "ru": {
        "holds": { "title": "Пять проектов, четыре демо." },
        "gets": {
          "title": "Четыре проекта, четыре демо.",
          "body": "Сначала коммерческие проекты: Yerkir и Nova Prism. За ними два моих: этот сайт и браузерная игра, которую я делаю с друзьями. Демо работают в браузере, на тестовых данных."
        }
      }
    },
    {
      "page": "work", "type": "metrics", "anchor": "in-numbers",
      "en": {
        "holds": { "items": [{ "value": "40+", "source": "Proof App" }] },
        "gets": {
          "items": [
            { "value": "600+", "label": "backend tests", "source": "Yerkir Real Estate" },
            { "value": "2", "label": "minutes between Bitrix24 deal syncs", "source": "Yerkir Real Estate" },
            { "value": "70", "label": "REST operations in the contract, each called in a test", "source": "Nova Prism" },
            { "value": "25", "label": "typed Socket.IO events", "source": "Nova Prism" },
            { "value": "35+", "label": "SQL migrations, append-only", "source": "norav.dev" },
            { "value": "590+", "label": "automated tests: site, CMS and schema", "source": "norav.dev" }
          ]
        }
      },
      "ru": {
        "holds": { "items": [{ "label": "таблиц Postgres с row-level security" }] },
        "gets": {
          "items": [
            { "value": "600+", "label": "тестов бэкенда", "source": "Yerkir Real Estate" },
            { "value": "2", "label": "минуты между синхронизациями сделок с Bitrix24", "source": "Yerkir Real Estate" },
            { "value": "70", "label": "REST-операций в контракте, каждая вызывается в тесте", "source": "Nova Prism" },
            { "value": "25", "label": "типизированных событий Socket.IO", "source": "Nova Prism" },
            { "value": "35+", "label": "SQL-миграций, только добавлением", "source": "norav.dev" },
            { "value": "590+", "label": "автотестов: сайт, CMS и схема", "source": "norav.dev" }
          ]
        }
      }
    },
    {
      "page": "work", "type": "tool_stack", "anchor": "built-with",
      "en": {
        "holds": { "tools": [{ "name": "Supabase" }, { "name": "Gemini 2.5 Flash" }] },
        "gets": {
          "tools": [
            { "mark": "Dj", "name": "Django", "note": "Yerkir's API, with Celery and RabbitMQ" },
            { "mark": "Pg", "name": "PostgreSQL", "note": "Under Yerkir's API, and the CMS with no ORM" },
            { "mark": "Dk", "name": "Docker", "note": "Yerkir's servers, and Nova Prism's two images" },
            { "mark": "Fy", "name": "Fastify", "note": "Nova Prism's API, validated against OpenAPI" },
            { "mark": "Io", "name": "Socket.IO", "note": "25 typed events in Nova Prism" },
            { "mark": "Nx", "name": "Next.js", "note": "Yerkir's public site, and the CMS behind this one" },
            { "mark": "Vi", "name": "Vite", "note": "This site, prerendered at build time" },
            { "mark": "Px", "name": "PixiJS", "note": "Yerevan Hood, with no build step" }
          ]
        }
      },
      "ru": {
        "holds": { "tools": [{ "note": "40+ таблиц Proof App и CMS без ORM" }] },
        "gets": {
          "tools": [
            { "note": "API Yerkir, с Celery и RabbitMQ" },
            { "note": "Под API Yerkir и в CMS, без ORM" },
            { "note": "Серверы Yerkir и два образа Nova Prism" },
            { "note": "API Nova Prism с проверкой по OpenAPI" },
            { "note": "25 типизированных событий в Nova Prism" },
            { "note": "Публичный сайт Yerkir и CMS этого сайта" },
            { "note": "Этот сайт, пререндеренный при сборке" },
            { "note": "Yerevan Hood, без сборки" }
          ]
        }
      }
    }
  ]$json$;

  -- The timeline's rows that change, in the same shape.
  jobs constant jsonb := $json$[
    {
      "slug": "yerkir",
      "en": { "holds": { "type": "Contract" }, "gets": { "role": "Full-stack & DevOps Engineer", "type": "One-year contract, full-time", "period": "Dec 2025 — Present" } },
      "ru": { "holds": { "type": "Контракт" }, "gets": { "role": "Full-stack & DevOps Engineer", "type": "Контракт на год, full-time", "period": "дек 2025 — сейчас" } }
    },
    {
      "slug": "vizogen",
      "en": { "holds": { "type": "Contract, remote" }, "gets": { "type": "Contract, part-time, remote" } },
      "ru": { "holds": { "type": "Контракт, удалённо" }, "gets": { "type": "Контракт, part-time, удалённо" } }
    },
    {
      "slug": "mts-web-services",
      "en": { "holds": { "type": "Remote" }, "gets": { "type": "Full-time, remote" } },
      "ru": { "holds": { "type": "Удалённо" }, "gets": { "type": "Full-time, удалённо" } }
    },
    {
      "slug": "fendr",
      "en": { "holds": { "type": "Yerevan" }, "gets": { "type": "6-month contract, part-time, remote" } },
      "ru": { "holds": { "type": "Ереван" }, "gets": { "type": "Контракт на 6 месяцев, part-time, удалённо" } }
    },
    {
      "slug": "proof-app",
      "en": {
        "holds": { "type": "Remote" },
        "gets": { "type": "Own project", "description": "Founder and only engineer, took it to a closed beta. The project is on pause.", "achievements": [] }
      },
      "ru": {
        "holds": { "type": "Удалённо" },
        "gets": { "type": "Собственный проект", "description": "Основатель и единственный инженер, довёл до закрытой беты. Проект на паузе.", "achievements": [] }
      }
    }
  ]$json$;

  nova_data constant jsonb := $json${
    "start": "2026-09",
    "image": "",
    "stack": [
      { "name": "Fastify" },
      { "name": "Socket.IO" },
      { "name": "OpenAPI" },
      { "name": "Drizzle" },
      { "name": "SQLite" },
      { "name": "React" },
      { "name": "Astro" },
      { "name": "Docker" }
    ]
  }$json$;
  nova_words constant jsonb := $json${
    "en": {
      "role": "Fullstack Engineer",
      "company": "Nova Prism",
      "type": "Freelance. Platform launched, now in support, ~10\u00a0h/week",
      "period": "Sep 2026 — Present",
      "description": "A trading platform of four apps in one monorepo.",
      "achievements": [
        { "text": "A Fastify and Socket.IO API with a trading engine and price feeds" },
        { "text": "70 REST operations in the OpenAPI contract, each called in a test" },
        { "text": "58 test files" }
      ]
    },
    "ru": {
      "role": "Fullstack Engineer",
      "company": "Nova Prism",
      "type": "Фриланс. Платформа запущена, сейчас техподдержка, ~10\u00a0ч/нед",
      "period": "сен 2026 — сейчас",
      "description": "Торговая платформа из четырёх приложений в одном монорепозитории.",
      "achievements": [
        { "text": "API на Fastify и Socket.IO с торговым движком и потоками цен" },
        { "text": "70 REST-операций в контракте OpenAPI, каждая вызывается в тесте" },
        { "text": "58 тестовых файлов" }
      ]
    }
  }$json$;

  -- The profile keeps one language, and its roles take the timeline's order.
  profile_jobs constant jsonb := $json${
    "Yerkir Real Estate": {
      "place": 1,
      "gets": { "role": "Full-stack & DevOps Engineer", "type": "One-year contract, full-time", "dates": "Dec 2025 – Present" }
    },
    "Fendr (via TIRSoft LLC)": { "place": 2, "gets": { "type": "6-month contract, part-time, remote" } },
    "Vizogen": { "gets": { "type": "Contract, part-time, remote" } },
    "MTS Web Services": { "gets": { "type": "Full-time, remote" } },
    "Proof App": {
      "gets": {
        "type": "Own project",
        "highlights": [{ "text": "Founder and only engineer, took it to a closed beta. The project is on pause." }]
      }
    }
  }$json$;
  profile_nova constant jsonb := $json${
    "role": "Fullstack Engineer",
    "company": "Nova Prism",
    "dates": "Sep 2026 – Present",
    "type": "Freelance. Platform launched, now in support, ~10\u00a0h/week",
    "highlights": [
      { "text": "A trading platform of four apps in one monorepo, with a Fastify and Socket.IO API, a trading engine and price feeds" },
      { "text": "70 REST operations in the OpenAPI contract, each called in a test" },
      { "text": "58 test files" }
    ]
  }$json$;

  nova_tiles constant text[] := array['apps in one trading platform', 'приложения в одной торговой платформе'];

  change jsonb;
  ids uuid[];
  touched uuid[] := '{}';
  nova uuid;
begin
-- 1. The words ---------------------------------------------------------------------
with changed as (
  update block_translations t
     set content = pg_temp.reworded(t.content, t.locale)
   where t.content <> pg_temp.reworded(t.content, t.locale)
  returning t.block_id
)
select array_agg(distinct block_id) into ids from changed;
touched := touched || coalesce(ids, '{}');

update pages p
   set seo = listing.reworded
  from (select id, jsonb_object_agg(lang, pg_temp.reworded(words, lang)) as reworded
          from pages cross join lateral jsonb_each(seo) as listed (lang, words)
         where jsonb_typeof(seo) = 'object'
         group by id) as listing
 where p.id = listing.id
   and p.seo <> listing.reworded;

-- 2. The sections' fields -------------------------------------------------------------
for change in select value from jsonb_array_elements(sections) loop
  with changed as (
    update block_translations t
       set content = t.content || (change #> array[t.locale, 'gets'])
      from blocks b
      join pages p on p.id = b.page_id
     where t.block_id = b.id
       and p.slug = change ->> 'page'
       and p.deleted_at is null
       and b.type = change ->> 'type'
       and (not change ? 'anchor' or b.anchor_id = change ->> 'anchor')
       and b.deleted_at is null
       and change ? t.locale
       -- With nothing to trade, the field is new: only a section without one gets it.
       and case when change -> t.locale ? 'holds'
                then t.content @> (change #> array[t.locale, 'holds'])
                else coalesce(t.content ->> 'format', '') = ''
           end
    returning t.block_id
  )
  select array_agg(distinct block_id) into ids from changed;
  touched := touched || coalesce(ids, '{}');
end loop;

-- About's tile counts Nova Prism's four apps now, so its number follows its new words.
with changed as (
  update block_translations
     set content = jsonb_set(content, '{tiles}', (
           select jsonb_agg(case when tile ->> 'title' = any (nova_tiles) then tile || '{"value": "4"}' else tile end order by place)
             from jsonb_array_elements(content -> 'tiles') with ordinality as listed (tile, place)))
   where jsonb_path_exists(content, '$.tiles[*] ? (@.value == "1" && (@.title == $en || @.title == $ru))',
                           jsonb_build_object('en', nova_tiles[1], 'ru', nova_tiles[2]))
  returning block_id
)
select array_agg(distinct block_id) into ids from changed;
touched := touched || coalesce(ids, '{}');

update blocks set version = version + 1 where id = any (touched);

-- 3. The timeline -------------------------------------------------------------------
touched := '{}';

with changed as (
  update entry_translations t
     set data = pg_temp.reworded(t.data, t.locale)
   where t.data <> pg_temp.reworded(t.data, t.locale)
  returning t.entry_id
)
select array_agg(distinct entry_id) into ids from changed;
touched := touched || coalesce(ids, '{}');

for change in select value from jsonb_array_elements(jobs) loop
  with changed as (
    update entry_translations t
       set data = t.data || (change #> array[t.locale, 'gets'])
      from entries e
     where t.entry_id = e.id
       and e.collection = 'experience'
       and e.slug = change ->> 'slug'
       and e.deleted_at is null
       and t.data @> (change #> array[t.locale, 'holds'])
    returning t.entry_id
  )
  select array_agg(distinct entry_id) into ids from changed;
  touched := touched || coalesce(ids, '{}');
end loop;

-- The time axis draws Yerkir from the month it began.
with changed as (
  update entries
     set data = data || '{"start": "2025-12"}'
   where collection = 'experience'
     and slug = 'yerkir'
     and deleted_at is null
     and data ->> 'start' = '2024-12'
  returning id
)
select array_agg(id) into ids from changed;
touched := touched || coalesce(ids, '{}');

-- Proof App is one line, so it names no tools. About's stack marks them on the other roles.
with changed as (
  update entries
     set data = data || '{"stack": []}'
   where collection = 'experience'
     and slug = 'proof-app'
     and deleted_at is null
     and id = any (touched)
     and data -> 'stack' <> '[]'
  returning id
)
select array_agg(id) into ids from changed;
touched := touched || coalesce(ids, '{}');

-- Nova Prism joins once, where the timeline already has Yerkir. The three current jobs then
-- stand in order above the rest, which keep the order they had.
if exists (select 1 from entries where collection = 'experience' and slug = 'yerkir' and deleted_at is null)
   and not exists (select 1 from entries where collection = 'experience' and slug = 'nova-prism') then
  insert into entries (collection, slug, position, is_visible, data)
  values ('experience', 'nova-prism', 0, true, nova_data)
  returning id into nova;

  insert into entry_translations (entry_id, locale, data, status)
  select nova, lang, words, 'ready' from jsonb_each(nova_words) as listed (lang, words);

  with ordered as (
    select id, row_number() over (
             order by coalesce(array_position(array['yerkir', 'fendr', 'nova-prism'], slug), 4), position, created_at) as place
      from entries
     where collection = 'experience' and deleted_at is null
  )
  update entries e set position = ordered.place * 1000 from ordered where e.id = ordered.id;
end if;

update entries set version = version + 1 where id = any (touched);

-- 4. The profile --------------------------------------------------------------------
update settings
   set value = pg_temp.reworded(value, 'en')
 where key = 'profile'
   and value <> pg_temp.reworded(value, 'en');

update settings
   set value = value || jsonb_build_object(
         'roles', (
           select jsonb_agg(role order by place, listed_at)
             from (select listed.role || coalesce(profile_jobs #> array[listed.role ->> 'company', 'gets'], '{}') as role,
                          coalesce((profile_jobs #>> array[listed.role ->> 'company', 'place'])::int, 4) as place,
                          listed.listed_at
                     from jsonb_array_elements(value -> 'roles') with ordinality as listed (role, listed_at)
                   union all
                   select profile_nova, 3, 0) as roles),
         'projects', (
           select coalesce(jsonb_agg(
                    case when project ->> 'name' = 'norav.dev' and project ->> 'summary' not like 'Personal project%'
                         then project || jsonb_build_object('summary', 'Personal project. ' || (project ->> 'summary'))
                         else project end
                    order by listed_at), '[]')
             from jsonb_array_elements(value -> 'projects') with ordinality as listed (project, listed_at)
            where project ->> 'name' <> 'Nova Prism'))
 where key = 'profile'
   and jsonb_typeof(value -> 'roles') = 'array'
   and jsonb_typeof(value -> 'projects') = 'array'
   and value -> 'roles' @> '[{"company": "Yerkir Real Estate"}]'
   and not value -> 'roles' @> '[{"company": "Nova Prism"}]';
end
$migration$;

-- =============================================================================
-- norav CMS · 0092 · The facts say what is true now
--
-- Nothing here is live until a release publishes it. The owner approved the words
-- below on 2026-12-23, after an audit of what the site says:
--
--   1. Yerkir's contract was for a year from December 2025 and has been extended,
--      so its format is "Contract, full-time" on the timeline, in the case study
--      and in the profile, which the terminal prints. The dates stay.
--   2. norav.dev's floors go up to what the code holds: 90+ migrations, 60+ API
--      routes in the CMS and 3000+ tests, on /work and in the case study.
--   3. /about's search listing no longer promises "the questions a hiring manager
--      asks": that section left the page.
--   4. /ru/about says the name and the role as the Russian home page does, and
--      the stack's groups and three of its phrases are in Russian. The names of
--      tools stay as they are.
--   5. The topics search engines read gain Node.js and PostgreSQL, and lose
--      Telegram Mini Apps, which is not an approved headline skill (facts.md).
--
-- A change looks for the words it replaces, so one someone has edited since stays
-- and a second run changes nothing. What changes goes up by a version, and a
-- translation that was ready is recorded as reviewed against the English beside it.
-- =============================================================================

do $migration$
declare
  -- [page, language, what the section's JSON says, what it will say]. A value is named with
  -- its key, so "30+" is never found inside "130+" or in a sentence.
  wording constant jsonb := $json$[
    ["work/yerkir", "en", "\"format\": \"One-year contract, full-time\"", "\"format\": \"Contract, full-time\""],
    ["work/yerkir", "ru", "\"format\": \"Контракт на год, full-time\"", "\"format\": \"Контракт, full-time\""],
    ["work", null, "\"value\": \"35+\"", "\"value\": \"90+\""],
    ["work", null, "\"value\": \"590+\"", "\"value\": \"3000+\""],
    ["work/norav", null, "\"value\": \"35+\"", "\"value\": \"90+\""],
    ["work/norav", null, "\"value\": \"30+\"", "\"value\": \"60+\""],
    ["work/norav", null, "\"value\": \"590+\"", "\"value\": \"3000+\""],
    ["work/norav", "en", "There are 35+ numbered SQL migrations", "There are 90+ numbered SQL migrations"],
    ["work/norav", "ru", "Здесь 35+ пронумерованных SQL-миграций", "Здесь 90+ пронумерованных SQL-миграций"]
  ]$json$;

  listing_was constant jsonb := $json${
    "en": "Fullstack Engineer in Yerevan, writing JavaScript and TypeScript since 2018. Experience, stack, and the questions a hiring manager asks.",
    "ru": "Fullstack Engineer из Еревана, пишу на JavaScript и TypeScript с 2018 года. Опыт, стек и вопросы, которые задаёт нанимающий менеджер."
  }$json$;
  listing_is constant jsonb := $json${
    "en": "Fullstack Engineer in Yerevan, writing JavaScript and TypeScript since 2018. Experience role by role, the numbers, and the stack.",
    "ru": "Fullstack Engineer из Еревана, пишу на JavaScript и TypeScript с 2018 года. Опыт по ролям, цифры и стек."
  }$json$;

  topics_were constant jsonb := $json$[
    { "name": "React" }, { "name": "Next.js" }, { "name": "TypeScript" }, { "name": "Design Systems" },
    { "name": "Micro-frontends" }, { "name": "Storybook" }, { "name": "Telegram Mini Apps" }
  ]$json$;
  topics_are constant jsonb := $json$[
    { "name": "React" }, { "name": "Next.js" }, { "name": "TypeScript" }, { "name": "Node.js" }, { "name": "PostgreSQL" },
    { "name": "Design Systems" }, { "name": "Micro-frontends" }, { "name": "Storybook" }
  ]$json$;

  -- A translation is laid over the English by place, so it is written only beside these four groups.
  stack_en constant jsonb := $json$[
    { "group": "Frontend", "items": "React 19, Next.js 16, TypeScript, Vite, TanStack Query, Tailwind CSS, shadcn/ui, Storybook, design systems, Module Federation, Core Web Vitals" },
    { "group": "Backend and data", "items": "Node.js, NestJS, Fastify, Hono, Python, Django, Django REST Framework, Celery, RabbitMQ, REST, GraphQL, OpenAPI, WebSockets, SSE, PostgreSQL, Drizzle, Supabase (Edge Functions, RLS, pgmq), Better Auth, Inngest, Bitrix24 API" },
    { "group": "Infrastructure, DevOps and testing", "items": "Docker, nginx, Cloudflare (Pages, R2, proxy), Cloudflare Workers, Vercel, GitHub Actions, Linux servers with systemd, backups with restore checks, Turborepo, Vitest, Playwright, MSW" },
    { "group": "AI", "items": "Gemini API, Anthropic API, MCP, Claude Code, Cursor" }
  ]$json$;
  stack_ru constant jsonb := $json$[
    { "group": "Фронтенд", "items": "React 19, Next.js 16, TypeScript, Vite, TanStack Query, Tailwind CSS, shadcn/ui, Storybook, дизайн-системы, Module Federation, Core Web Vitals" },
    { "group": "Бэкенд и данные", "items": "Node.js, NestJS, Fastify, Hono, Python, Django, Django REST Framework, Celery, RabbitMQ, REST, GraphQL, OpenAPI, WebSockets, SSE, PostgreSQL, Drizzle, Supabase (Edge Functions, RLS, pgmq), Better Auth, Inngest, Bitrix24 API" },
    { "group": "Инфраструктура, DevOps и тесты", "items": "Docker, nginx, Cloudflare (Pages, R2, proxy), Cloudflare Workers, Vercel, GitHub Actions, Linux-серверы с systemd, бэкапы с проверкой восстановления, Turborepo, Vitest, Playwright, MSW" },
    { "group": "AI", "items": "Gemini API, Anthropic API, MCP, Claude Code, Cursor" }
  ]$json$;

  change jsonb;
  ids uuid[];
  touched uuid[] := '{}';
begin
-- 1 and 2. The sections ---------------------------------------------------------------
for change in select value from jsonb_array_elements(wording) loop
  with changed as (
    update block_translations t
       set content = replace(t.content::text, change ->> 2, change ->> 3)::jsonb
      from blocks b
      join pages p on p.id = b.page_id
     where t.block_id = b.id
       and p.slug = change ->> 0
       and p.deleted_at is null
       and b.deleted_at is null
       and t.locale = coalesce(change ->> 1, t.locale)
       and position(change ->> 2 in t.content::text) > 0
    returning t.block_id
  )
  select array_agg(distinct block_id) into ids from changed;
  touched := touched || coalesce(ids, '{}');
end loop;

-- 4. The Russian About: no name of its own, or the English one.
with changed as (
  update block_translations t
     set content = t.content || jsonb_strip_nulls(jsonb_build_object(
           'name', case when coalesce(t.content ->> 'name', '') in ('', 'Norayr Avetisyan') then 'Норайр Аветисян' end,
           'role', case when coalesce(t.content ->> 'role', '') in ('', 'Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows')
                        then 'Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI-воркфлоу' end))
    from blocks b
    join pages p on p.id = b.page_id
    join block_translations en on en.block_id = b.id and en.locale = 'en'
   where t.block_id = b.id
     and t.locale = 'ru'
     and p.slug = 'about'
     and p.deleted_at is null
     and b.type = 'about'
     and b.deleted_at is null
     and en.content @> '{"name": "Norayr Avetisyan", "role": "Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows"}'
     and (coalesce(t.content ->> 'name', '') in ('', 'Norayr Avetisyan')
          or coalesce(t.content ->> 'role', '') in ('', 'Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows'))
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

-- 1. The timeline -----------------------------------------------------------------------
with changed as (
  update entry_translations t
     set data = t.data || case t.locale when 'en' then '{"type": "Contract, full-time"}'::jsonb else '{"type": "Контракт, full-time"}'::jsonb end
    from entries e
   where t.entry_id = e.id
     and e.collection = 'experience'
     and e.slug = 'yerkir'
     and e.deleted_at is null
     and t.data ->> 'type' = case t.locale when 'en' then 'One-year contract, full-time' else 'Контракт на год, full-time' end
  returning t.entry_id
)
select array_agg(distinct entry_id) into ids from changed;

update entries set version = version + 1 where id = any (ids);

insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at)
select 'entry', ru.entry_id::text, ru.locale, en.data, now()
  from entry_translations ru
  join entry_translations en on en.entry_id = ru.entry_id and en.locale = 'en'
 where ru.locale = 'ru'
   and ru.status = 'ready'
   and ru.entry_id = any (ids)
on conflict (unit_type, unit_id, locale) do update
   set source = excluded.source, reviewed_at = excluded.reviewed_at, reviewed_by = null;

-- 3. The search listing --------------------------------------------------------------------
with changed as (
  update pages p
     set seo = (
           select jsonb_object_agg(lang, case when words ->> 'description' = listing_was ->> lang
                                              then words || jsonb_build_object('description', listing_is ->> lang)
                                              else words end)
             from jsonb_each(p.seo) as listed (lang, words))
   where p.slug = 'about'
     and p.deleted_at is null
     and (p.seo #>> '{en,description}' = listing_was ->> 'en' or p.seo #>> '{ru,description}' = listing_was ->> 'ru')
  returning p.id, p.seo
)
update translation_reviews r
   set source = changed.seo -> 'en', reviewed_at = now(), reviewed_by = null
  from changed
 where r.unit_type = 'seo'
   and r.unit_id = changed.id::text
   and r.locale = 'ru'
   and r.status = 'ready';

-- 1, 4 and 5. The profile ------------------------------------------------------------------
update settings
   set value = jsonb_set(value, '{roles}', (
         select jsonb_agg(case when role ->> 'company' = 'Yerkir Real Estate' and role ->> 'type' = 'One-year contract, full-time'
                               then role || '{"type": "Contract, full-time"}' else role end order by place)
           from jsonb_array_elements(value -> 'roles') with ordinality as listed (role, place)))
 where key = 'profile'
   and value -> 'roles' @> '[{"company": "Yerkir Real Estate", "type": "One-year contract, full-time"}]';

update settings
   set value = value || jsonb_build_object('knowsAbout', topics_are)
 where key = 'profile'
   and value -> 'knowsAbout' = topics_were;

-- The Russian profile holds the stack alone: the rest still reads in English, and the
-- Translations screen says so. One someone has begun stays as it is.
with written as (
  insert into setting_translations (key, locale, value)
  select key, 'ru', jsonb_build_object('skills', stack_ru)
    from settings
   where key = 'profile'
     and value -> 'skills' = stack_en
  on conflict (key, locale) do nothing
  returning key
)
insert into translation_reviews (unit_type, unit_id, locale, status, source, reviewed_at)
select 'setting', s.key, 'ru', 'ready', s.value, now()
  from settings s
  join written w on w.key = s.key
on conflict (unit_type, unit_id, locale) do update
   set status = excluded.status, source = excluded.source, reviewed_at = excluded.reviewed_at, reviewed_by = null;
end
$migration$;

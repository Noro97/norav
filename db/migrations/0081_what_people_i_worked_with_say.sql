-- =============================================================================
-- norav CMS · 0081 · What people I've worked with say
--
-- Nothing here is live until a release publishes it. The owner asked on
-- 2026-12-19 for quotes on the home page, right under the jobs: two people,
-- each with a topic, a role, a company and a LinkedIn profile, in the owner's
-- own wording.
--
-- The section goes between the jobs and whatever follows them. A home page with
-- no jobs, or one that already has quotes, is left alone, so a second run
-- changes nothing.
-- =============================================================================
do $migration$
declare
  -- Russian holds only what a translator owns: a name, a company and a profile
  -- are the same in both languages and come from English.
  words constant jsonb := $json${
    "en": {
      "sectionLabel": "Testimonials",
      "title": "What people I've worked with say",
      "description": "",
      "quotes": [
        {
          "tag": "Quality",
          "quote": "Norayr builds the Fendr frontend: the admin panel and the partner portal in React and TypeScript. He turns every review comment into a rule with an automated check, so it never has to be repeated.",
          "author": "Karlen G",
          "role": "Senior Frontend Developer",
          "company": "Fendr",
          "linkedin": "https://www.linkedin.com/in/karlen-grigoryan/"
        },
        {
          "tag": "Discipline",
          "quote": "I recommend Norayr as a strong and highly disciplined frontend developer. Mandatory unit and e2e tests in every task, and the habit of checking everything locally exactly the way CI does.",
          "author": "Artur S.",
          "role": "CEO",
          "company": "TIRSoft",
          "linkedin": "https://www.linkedin.com/in/artur-soghomonyan/"
        }
      ]
    },
    "ru": {
      "sectionLabel": "Отзывы",
      "title": "Что говорят те, с кем я работал",
      "description": "",
      "quotes": [
        {
          "tag": "Качество",
          "quote": "Норайр делает фронтенд Fendr: панель администратора и портал партнёров на React и TypeScript. Каждое замечание с ревью он превращает в правило с автоматической проверкой, чтобы его не пришлось повторять.",
          "role": "Senior Frontend Developer"
        },
        {
          "tag": "Дисциплина",
          "quote": "Рекомендую Норайра как сильного и очень дисциплинированного фронтенд-разработчика. Обязательные юнит- и e2e-тесты в каждой задаче и привычка проверять всё локально ровно так же, как это делает CI.",
          "role": "CEO"
        }
      ]
    }
  }$json$;
  home uuid;
  jobs_at numeric;
  next_at numeric;
  added uuid;
begin
select p.id, b.position into home, jobs_at
  from pages p
  join blocks b on b.page_id = p.id and b.type = 'experience' and b.deleted_at is null
 where p.slug = 'home' and p.deleted_at is null
 order by b.position
 limit 1;

if home is null
   or exists (select 1 from blocks where page_id = home and type = 'testimonials' and deleted_at is null) then
  return;
end if;

select min(position) into next_at
  from blocks
 where page_id = home and deleted_at is null and position > jobs_at;

insert into blocks (page_id, type, position, anchor_id, settings, is_visible)
values (home, 'testimonials', coalesce((jobs_at + next_at) / 2, jobs_at + 1000), 'testimonials', '{}', true)
returning id into added;

insert into block_translations (block_id, locale, content, status)
select added, lang, content, 'ready' from jsonb_each(words) as listed (lang, content);
end
$migration$;

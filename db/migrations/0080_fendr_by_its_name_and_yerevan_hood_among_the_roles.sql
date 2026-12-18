-- =============================================================================
-- norav CMS · 0080 · Fendr goes by its own name, and Yerevan Hood is a role
--
-- Nothing here is live until the next release publishes it. The owner asked on
-- 2026-12-19, of the home page's "Where I've worked.", to drop the company in
-- brackets after Fendr and to show Yerevan Hood where Proof App stood.
--
-- The home page shows the first three roles, so Yerevan Hood goes third, after
-- Yerkir. Proof App keeps its place in the full list on /about. The profile's
-- roles, which the terminal and the chat read, follow the same list. The facts
-- are the case study's and docs/plan/facts.md's. A second run changes nothing.
-- =============================================================================

with renamed as (
  update entry_translations t
     set data = jsonb_set(t.data, '{company}', '"Fendr"'::jsonb)
    from entries e
   where e.id = t.entry_id
     and e.collection = 'experience'
     and e.slug = 'fendr'
     and e.deleted_at is null
     and t.data ->> 'company' in ('Fendr (via TIRSoft LLC)', 'Fendr (через TIRSoft LLC)')
  returning t.entry_id
)
update entries set version = version + 1 where id in (select entry_id from renamed);

with yerkir as (
  select position
    from entries
   where collection = 'experience' and slug = 'yerkir' and deleted_at is null
), place as (
  select yerkir.position as after,
         (select min(e.position)
            from entries e
           where e.collection = 'experience' and e.deleted_at is null and e.position > yerkir.position) as before
    from yerkir
), added as (
  insert into entries (collection, slug, position, is_visible, data)
  select 'experience', 'yerevan-hood', coalesce((place.after + place.before) / 2, place.after + 1000), true, $json${
    "start": "2026-06",
    "stack": [
      { "name": "JavaScript" },
      { "name": "PixiJS" },
      { "name": "Web Audio API" }
    ],
    "image": ""
  }$json$::jsonb
    from place
  on conflict (collection, slug) where deleted_at is null do nothing
  returning id
)
insert into entry_translations (entry_id, locale, data, status)
select added.id, words.locale, words.data, 'ready'
  from added
 cross join (values
   ('en', $json${
     "role": "Creator & Developer",
     "company": "Yerevan Hood",
     "type": "Own project",
     "period": "Jun 2026 — Present",
     "description": "A 2D beat-'em-up set in Kond, Yerevan. I build it alone, and it plays in the browser.",
     "achievements": [
       { "text": "Three chapters, nine waves, three bosses and six modes, in Armenian, Russian and English" },
       { "text": "PixiJS 8 on plain ES modules, with no build step" },
       { "text": "AI-generated art (Google's image model), all sound synthesized in the browser, desktop with keyboard or gamepad" },
       { "text": "24 unit-test files, and three seeded runs checked against recordings" }
     ]
   }$json$::jsonb),
   ('ru', $json${
     "role": "Автор и разработчик",
     "company": "Yerevan Hood",
     "type": "Свой проект",
     "period": "июн 2026 — сейчас",
     "description": "2D-битэмап в Конде, старом районе Еревана. Делаю его один, играть можно прямо в браузере.",
     "achievements": [
       { "text": "Три главы, девять волн, три босса и шесть режимов, на армянском, русском и английском" },
       { "text": "PixiJS 8 на обычных ES-модулях, без сборки" },
       { "text": "Арт сгенерирован ИИ (модель изображений Google), весь звук синтезируется в браузере, играть на компьютере с клавиатурой или геймпадом" },
       { "text": "24 файла юнит-тестов и три забега с seed, которые сверяются с записью" }
     ]
   }$json$::jsonb)
 ) as words (locale, data);

update settings
   set value = jsonb_set(value, '{roles}', (
         select jsonb_agg(
                  case when role ->> 'company' = 'Fendr (via TIRSoft LLC)'
                       then role || '{"company": "Fendr"}'::jsonb
                       else role end
                  order by place)
           from jsonb_array_elements(value -> 'roles') with ordinality as listed (role, place))),
       updated_at = now()
 where key = 'profile'
   and value -> 'roles' @> '[{"company": "Fendr (via TIRSoft LLC)"}]'::jsonb;

update settings
   set value = jsonb_set(value, '{roles}', (
         select jsonb_agg(role order by place)
           from (select role, place::numeric as place
                   from jsonb_array_elements(value -> 'roles') with ordinality as listed (role, place)
                 union all
                 select $json${
                   "role": "Creator & Developer",
                   "company": "Yerevan Hood",
                   "type": "Own project",
                   "dates": "Jun 2026 – Present",
                   "highlights": [
                     { "text": "A 2D beat-'em-up set in Kond, Yerevan, built alone, that plays in the browser" },
                     { "text": "Three chapters, nine waves, three bosses and six modes, in Armenian, Russian and English" },
                     { "text": "PixiJS 8 on plain ES modules, with no build step" },
                     { "text": "AI-generated art (Google's image model), all sound synthesized in the browser, desktop with keyboard or gamepad" },
                     { "text": "24 unit-test files, and three seeded runs checked against recordings" }
                   ]
                 }$json$::jsonb,
                 (select min(place) + 0.5
                    from jsonb_array_elements(value -> 'roles') with ordinality as listed (role, place)
                   where role ->> 'company' = 'Yerkir Real Estate')) as roles)),
       updated_at = now()
 where key = 'profile'
   and value -> 'roles' @> '[{"company": "Yerkir Real Estate"}]'::jsonb
   and not value -> 'roles' @> '[{"company": "Yerevan Hood"}]'::jsonb;

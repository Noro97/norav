-- =============================================================================
-- norav CMS · 0053 · The demos leave the home page
--
-- Written as a draft. Nothing here is live until a release publishes it.
--
-- Milestone 4 finishes the home page as a business card (docs/plan/milestone-4.md;
-- S29): the hero, the case studies, the four numbers, the three latest roles,
-- contact. On the home page only:
--
--   1. The live demos' list, the one anchored `demos`, is soft-deleted. `/work`
--      lists the same demos under the same anchor, and stays as it is (D4).
--   2. The case studies' list gains the line that takes its place: words in
--      English and Russian, and the link, `/work`, once, in English, since the
--      link is the same in every language and the site merges it into each.
--   3. The numbers move below the case studies, the order milestone-4.md gives.
--   4. The roles show the three newest, from the top of the collection.
--
-- Each block that changes gets its version up by one, so an editor holding it
-- from before gets a conflict rather than writing it back.
--
-- A second run changes nothing: the demos are gone, the line's words are set,
-- the numbers sit below the case studies and the roles have their limit. An
-- edit made since, such as other words for the line, is kept. A database with
-- no home page, or a home page without one of these blocks, is left as it was
-- where that block would be.
-- =============================================================================

do $migration$
declare
  home uuid := (select id from pages where slug = 'home');
  studies uuid;
  studies_at numeric;
  strip uuid;
  strip_at numeric;
  next_at numeric;
  changed integer;
  written integer := 0;
begin
if home is null then
  return;
end if;

-- 1. The demos leave.
update blocks
   set deleted_at = now(),
       version = version + 1
 where page_id = home
   and type = 'work_index'
   and anchor_id = 'demos'
   and deleted_at is null;

-- 2. The line under the case studies, where it has no words, or no link, yet.
select id, position into studies, studies_at
  from blocks
 where page_id = home and type = 'work_index' and anchor_id = 'case-studies' and deleted_at is null;

if studies is not null then
  update block_translations t
     set content = t.content || jsonb_build_object('linkLabel', copy.label)
    from (values
      ('en', 'Four demos you can run in the browser'),
      ('ru', 'Четыре демо, которые работают прямо в браузере')
    ) as copy (locale, label)
   where t.block_id = studies
     and t.locale = copy.locale
     and coalesce(t.content ->> 'linkLabel', '') = '';
  get diagnostics changed = row_count;
  written := written + changed;

  update block_translations
     set content = content || '{"linkHref": "/work"}'::jsonb
   where block_id = studies
     and locale = 'en'
     and coalesce(content ->> 'linkHref', '') = '';
  get diagnostics changed = row_count;
  written := written + changed;

  if written > 0 then
    update blocks set version = version + 1 where id = studies;
  end if;

  -- 3. The numbers below the case studies, if they still sit above them.
  select id, position into strip, strip_at
    from blocks
   where page_id = home and type = 'impact_strip' and deleted_at is null
   order by position
   limit 1;
  if strip is not null and strip_at < studies_at then
    select min(position) into next_at
      from blocks
     where page_id = home and deleted_at is null and position > studies_at;
    update blocks
       -- Halfway between the case studies and what follows them, or after them when nothing does.
       set position = case when next_at is null then studies_at + 1000 else (studies_at + next_at) / 2 end,
           version = version + 1
     where id = strip;
  end if;
end if;

-- 4. Three roles.
update blocks
   set settings = settings || '{"limit": 3}'::jsonb,
       version = version + 1
 where page_id = home
   and type = 'experience'
   and deleted_at is null
   and settings -> 'limit' is null;
end
$migration$;

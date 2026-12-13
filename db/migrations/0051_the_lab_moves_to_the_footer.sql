-- =============================================================================
-- norav CMS · 0051 · The Lab moves to the footer
--
-- Written as a draft. Nothing here is live until a release publishes it.
--
-- Milestone 4 takes the Lab teaser off the home page and puts it in the footer
-- (owner, 2026-12-13; docs/plan/milestone-4.md). The block keeps its type, its
-- id, its words in every language and its settings: only its page changes, from
-- `home` to `site`, the page every page ends with. There it sits after the
-- footer's own block and before the terminal, as in comp B: the footer's links,
-- then the Lab, then the terminal and the button that opens it, so reading
-- order follows the page at every width. The site draws it as a small card
-- there (LabTeaser in src/components/sections).
--
-- The version goes up by one, so an editor holding the block from before gets
-- a conflict rather than writing it back onto the home page.
--
-- A second run finds no teaser on the home page and changes nothing. A database
-- with no `site` page, with a teaser on `site` already, or with a block there
-- holding the teaser's anchor (unique on a page), is left as it was.
-- =============================================================================

do $migration$
declare
  site uuid := (select id from pages where slug = 'site');
  teaser uuid;
  footer_at numeric;
  next_at numeric;
  last_at numeric;
begin
if site is null then
  return;
end if;
if exists (select 1 from blocks where page_id = site and type = 'lab_teaser' and deleted_at is null) then
  return;
end if;

select b.id into teaser
  from blocks b
  join pages p on p.id = b.page_id
 where p.slug = 'home' and b.type = 'lab_teaser' and b.deleted_at is null
 order by b.position
 limit 1;
if teaser is null then
  return;
end if;
if exists (
  select 1
    from blocks held
    join blocks moving on moving.id = teaser
   where held.page_id = site and held.deleted_at is null and held.anchor_id = moving.anchor_id
) then
  return;
end if;

select position into footer_at
  from blocks where page_id = site and type = 'site_footer' and deleted_at is null
 order by position limit 1;
select min(position) into next_at
  from blocks where page_id = site and deleted_at is null and position > footer_at;
select max(position) into last_at
  from blocks where page_id = site and deleted_at is null;

update blocks
   set page_id = site,
       -- Halfway between the footer and whatever follows it; after the footer when
       -- nothing does; after everything when the page has no footer block.
       position = case
         when footer_at is null then coalesce(last_at, 0) + 1000
         when next_at is null then footer_at + 1000
         else (footer_at + next_at) / 2
       end,
       version = version + 1
 where id = teaser;
end
$migration$;

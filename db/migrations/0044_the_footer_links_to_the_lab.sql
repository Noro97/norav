-- =============================================================================
-- norav CMS · 0044 · The footer links to the Lab
--
-- Written as a draft. Nothing here is live until a release publishes it.
--
-- The footer's page links gain "Lab", after Writing and only in the footer,
-- like Writing. The owner approved the label on 2026-12-04. Russian says "Lab"
-- too, as the home page's teaser does («Открыть Lab»).
--
-- The link is /lab/, in `external`. The Lab is another project, served at
-- /lab/ by a rewrite in vercel.json, so this site's router has no page for it,
-- and a page item would be dropped. The site loads a path in `external` in the
-- same tab, past the router, and leaves it as written on /ru: the Lab is in
-- English only.
--
-- A second run writes the same values again. A database with no site yet, like
-- the one the schema tests build before their fixtures, is left as it was.
-- =============================================================================

-- Content means a seeded or imported site, which always has a hero.
create temporary table before as
  select exists (select 1 from blocks where type = 'hero' and deleted_at is null) as has_content;

do $migration$
begin
if not (select has_content from pg_temp.before) then
  return;
end if;

insert into entries (collection, slug, position, is_visible, data)
-- 6750: after Writing's 6500 and before the hidden Automation's 7000, so no two share a place.
values ('navigation', 'lab', 6750, true, '{"page":"","external":"/lab/","footerOnly":true}'::jsonb)
on conflict (collection, slug) where deleted_at is null do update
  set position = excluded.position, is_visible = true, data = excluded.data;

insert into entry_translations (entry_id, locale, data, status)
select e.id, locale, '{"label":"Lab"}'::jsonb, 'ready'
  from entries e
 cross join (values ('en'), ('ru')) as locales (locale)
 where e.collection = 'navigation' and e.slug = 'lab' and e.deleted_at is null
on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';
end
$migration$;

drop table pg_temp.before;

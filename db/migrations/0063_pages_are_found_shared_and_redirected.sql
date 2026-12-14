-- =============================================================================
-- norav CMS · 0063 · How a page is found, shared and reached (CMS A6)
--
-- 1. A page says how search treats it: an address search should count as its
--    own instead (a site path or an https address, empty for none), whether
--    search should leave it out, and whether sitemap.xml lists it. A page that
--    sets none of them publishes as every page did before.
--
-- 2. A page goes to the Trash, as sections, rows and posts do (A3), and comes
--    back with its sections. `deleted_at` hides it from the admin and from
--    every publish. The slug stays unique across live and trashed pages, so a
--    trashed page keeps its address until it is restored or deleted for good.
--
-- 3. Redirects, edited on their own screen and published in the snapshot: the
--    site's build writes a stub at each "from", and the app follows it. The
--    checks (no loops, no "from" over a live page, a "to" that resolves) are
--    the CMS's, since they depend on the pages of the moment.
--
-- 4. A menu item says where it is listed: the menu at the top, the footer or
--    both. Rows saved before held `footerOnly`; each row gets the placement it
--    already had, and keeps `footerOnly`, which the site read until this
--    stage. The site reads `placement` first, so this changes nothing a reader
--    sees, in this version or any older one.
--
-- Additive: the code before A6 reads none of these columns, rows or keys.
-- =============================================================================

alter table pages
  add column deleted_at timestamptz,
  add column canonical  text not null default '' check (length(canonical) <= 300),
  add column noindex    boolean not null default false,
  add column in_sitemap boolean not null default true;

create index pages_deleted_idx on pages (deleted_at) where deleted_at is not null;

create table redirects (
  id          uuid primary key default gen_random_uuid(),
  -- A site path with no language prefix: the publish writes it in every language.
  from_path   text not null unique check (from_path ~ '^/[^/]' and length(from_path) <= 300),
  -- A site path or an https address.
  to_path     text not null check (length(to_path) between 1 and 500),
  permanent   boolean not null default true,
  note        text not null default '' check (length(note) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger redirects_updated_at before update on redirects
  for each row execute function set_updated_at();

-- Each menu item gets the placement it already had.
update entries
   set data = data || jsonb_build_object(
         'placement',
         case when (data ->> 'footerOnly')::boolean is true then 'footer' else 'both' end
       )
 where collection = 'navigation'
   and not (data ? 'placement');

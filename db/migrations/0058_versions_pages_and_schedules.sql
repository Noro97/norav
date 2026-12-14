-- =============================================================================
-- norav CMS · 0058 · Versions, page publishes and scheduled publishes
--
-- Three things the admin's history and publishing grow into:
--
-- 1. Posts keep revisions like every other thing an editor saves. 0006 allowed
--    blocks, entries, pages and settings only.
--
-- 2. A publication can take some pages, not the whole site. It is still a full
--    document: the live one with those pages' drafts swapped in. `scope` says
--    what it took, `{ "pages": ["work"], "posts": [] }`, and is null for a
--    publish of everything, which every publication before this one was.
--
-- 3. A publish can be set for later. A row waits as 'pending' until the cron
--    route finds it due, claims it as 'running', and leaves it 'done' with the
--    version it cut or 'failed' with why. `page_ids` null is the whole site.
-- =============================================================================

alter table revisions drop constraint revisions_entity_type_check;
alter table revisions
  add constraint revisions_entity_type_check
  check (entity_type in ('block', 'entry', 'page', 'settings', 'post'));

-- The settings rows are keyed by text, so their history is read by key.
create index revisions_key_idx on revisions (entity_type, entity_key, created_at desc)
  where entity_key is not null;

alter table publications add column scope jsonb
  check (scope is null or jsonb_typeof(scope) = 'object');

create table publish_schedules (
  id          uuid primary key default gen_random_uuid(),
  run_at      timestamptz not null,
  page_ids    uuid[] check (page_ids is null or cardinality(page_ids) > 0),
  note        text check (note is null or length(note) <= 200),
  status      text not null default 'pending'
              check (status in ('pending', 'running', 'done', 'failed', 'cancelled')),
  result      jsonb,
  version     bigint references publications(version) on delete set null,
  created_by  uuid references admin_users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  ran_at      timestamptz
);
create index publish_schedules_due_idx on publish_schedules (run_at) where status = 'pending';
create trigger publish_schedules_updated_at before update on publish_schedules
  for each row execute function set_updated_at();

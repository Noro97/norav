-- =============================================================================
-- norav CMS · 0062 · A translation remembers what it was reviewed against
--
-- The Translations screen (CMS A5) shows every translation as missing, behind
-- English or ready, and side-by-side editing marks what English changed since
-- the translation was last reviewed. For that, each translation keeps the
-- English document it was reviewed against, in a table of its own: writing it
-- on the content rows would move their `updated_at`, which says a page or a
-- post holds work the site doesn't have yet, and is a setting's version.
--
-- `status` is the state of a translation that has no status of its own: a
-- post's, a page's search listing's and a setting's. A section's and a row's
-- stay on `block_translations` and `entry_translations`, where the editor and
-- the publish dialog read them, and are null here.
--
-- `source` is the whole source document as it was when the translation was
-- last reviewed: the screen compares the words a translator owns in it. Null
-- means it was never reviewed against anything, as when English was copied in.
-- `reviewed_at` is null where this migration filled it in.
--
-- The profile's Russian is a translation of the `profile` setting, kept as
-- `block_translations` keeps a section's: only the words, overlaid on the
-- source's document when publishing.
-- =============================================================================

create table setting_translations (
  key         text not null references settings(key) on delete cascade,
  locale      text not null check (locale in ('en', 'ru')),
  value       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  primary key (key, locale)
);
create trigger setting_translations_updated_at before update on setting_translations
  for each row execute function set_updated_at();

create table translation_reviews (
  -- `seo` is a page's search listing, keyed by the page's id; a setting is keyed by its key.
  unit_type    text not null check (unit_type in ('block', 'entry', 'post', 'seo', 'setting')),
  unit_id      text not null,
  locale       text not null check (locale in ('en', 'ru')),
  status       text check (status in ('ready', 'stale')),
  source       jsonb,
  reviewed_at  timestamptz,
  reviewed_by  uuid references admin_users(id) on delete set null,
  primary key (unit_type, unit_id, locale),
  constraint translation_reviews_status_where_none_is_kept
    check ((unit_type in ('block', 'entry')) = (status is null))
);

-- A translation marked ready was in step with the English beside it now.
insert into translation_reviews (unit_type, unit_id, locale, source)
select 'block', t.block_id::text, t.locale, s.content
  from block_translations t
  join block_translations s on s.block_id = t.block_id and s.locale = 'en'
 where t.locale <> 'en' and t.status = 'ready'
on conflict do nothing;

insert into translation_reviews (unit_type, unit_id, locale, source)
select 'entry', t.entry_id::text, t.locale, s.data
  from entry_translations t
  join entry_translations s on s.entry_id = t.entry_id and s.locale = 'en'
 where t.locale <> 'en' and t.status = 'ready'
on conflict do nothing;

insert into translation_reviews (unit_type, unit_id, locale, status, source)
select 'post', t.post_id::text, t.locale, 'ready',
       jsonb_build_object('title', s.title, 'excerpt', s.excerpt, 'bodyHtml', s.body_html, 'seo', s.seo)
  from post_translations t
  join post_translations s on s.post_id = t.post_id and s.locale = 'en'
 where t.locale <> 'en'
on conflict do nothing;

insert into translation_reviews (unit_type, unit_id, locale, status, source)
select 'seo', p.id::text, 'ru', 'ready', p.seo -> 'en'
  from pages p
 where jsonb_typeof(p.seo -> 'ru') = 'object' and jsonb_typeof(p.seo -> 'en') = 'object'
on conflict do nothing;

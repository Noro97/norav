-- =============================================================================
-- norav CMS · 0057 · The library describes its files
--
-- A file used to carry one thing a person wrote: its alt text, which upload
-- filled with the file's name and nothing could change. So every alt in the
-- library was a file name, and the name had nowhere else to live.
--
-- Now a file has a display name, alt text and a caption per locale, where it
-- came from and under what licence (D12 asks that generated images and 3D
-- models record both), tags to find it by, a focal point that crops keep in
-- frame, and for a video, a poster chosen from the library.
--
-- The alt each row has today was its file name, so it moves to `name` and the
-- alt is cleared: an empty alt says "nobody has described this yet", which a
-- file name only pretended to. The site never reads a library alt, so nothing
-- published changes. Files imported from the site's own folder kept that path
-- in `alt.source`; it moves to `source`.
--
-- A replaced file's old bytes become a deleted row of their own (since 0028).
-- `replaced_by` says which entry took over, so the trash can call it an
-- earlier version rather than a stranger.
-- =============================================================================

alter table media
  add column name        text not null default '',
  add column caption     jsonb not null default '{}'::jsonb,   -- { en, ru }
  add column source      text not null default '',
  add column licence     text not null default '',
  add column focal_x     real,
  add column focal_y     real,
  add column tags        text[] not null default '{}',
  add column poster_id   uuid references media(id) on delete set null,
  add column replaced_by uuid references media(id) on delete set null;

-- A focal point is both coordinates or neither, each a share of the side
-- from the left or top edge. Neither means the centre, as crops have always been.
alter table media add constraint media_focal_point check (
  (focal_x is null) = (focal_y is null)
  and (focal_x is null or (focal_x between 0 and 1 and focal_y between 0 and 1))
);
alter table media add constraint media_described_lengths check (
  char_length(name) <= 200 and char_length(source) <= 500 and char_length(licence) <= 200
);
alter table media add constraint media_tags_count check (cardinality(tags) <= 20);
alter table media add constraint media_poster_not_self check (poster_id is null or poster_id <> id);

create index media_tags_idx on media using gin (tags) where deleted_at is null;
create index media_trash_idx on media (deleted_at desc) where deleted_at is not null and purged_at is null;

update media
   set name = left(coalesce(nullif(trim(alt->>'en'), ''), ''), 200),
       source = left(coalesce(alt->>'source', ''), 500),
       alt = '{}'::jsonb;

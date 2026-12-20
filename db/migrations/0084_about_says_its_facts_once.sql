-- =============================================================================
-- norav CMS · 0084 · About says its facts once
--
-- Nothing here is live until the next release publishes it. The owner asked on
-- 2026-12-20 to change "At a glance", six tiles that took a screen to repeat
-- the facts above them, and chose to drop the section and keep what only it
-- said: how well each language, which university, since when, and the hours
-- shared with the EU and the US. Those move into the facts, in both languages,
-- in the words the tiles had.
--
-- Only a fact that still has its old value changes, in its place in the list,
-- so one the owner has rewritten stays. The tiles go to the Trash, found by
-- the anchor 0055 gave them, and the block type stays, though no page places
-- one now. A second run changes nothing.
-- =============================================================================

with fuller (locale, before, after) as (
  values
    ('en', 'Yerevan, Armenia (UTC+4)', 'Yerevan, Armenia (UTC+4). Remote, with EU and US hours overlapping'),
    ('en', '8+ years', '8+ years, since August 2018'),
    ('en', 'Armenian, Russian, English', 'Armenian (native), Russian (fluent), English (professional)'),
    ('en', 'BSc Computer Science', 'BSc Computer Science, Armenian State University of Economics'),
    ('ru', 'Ереван, Армения (UTC+4)', 'Ереван, Армения (UTC+4). Удалённо, мои часы пересекаются с EU и US'),
    ('ru', '8+ лет', '8+ лет, с августа 2018'),
    ('ru', 'армянский, русский, английский', 'армянский (родной), русский (свободно), английский (профессионально)'),
    ('ru', 'Бакалавр, Computer Science', 'Бакалавр, Computer Science. Армянский государственный экономический университет')
),
changed as (
  update block_translations t
     set content = jsonb_set(
           t.content,
           '{facts}',
           (select jsonb_agg(
                     case when f.after is null then fact else jsonb_set(fact, '{value}', to_jsonb(f.after)) end
                     order by position)
              from jsonb_array_elements(t.content -> 'facts') with ordinality as listed(fact, position)
              left join fuller f on f.locale = t.locale::text and f.before = fact ->> 'value')
         )
    from blocks b
    join pages p on p.id = b.page_id
   where t.block_id = b.id
     and p.slug = 'about'
     and p.deleted_at is null
     and b.type = 'about'
     and b.deleted_at is null
     and jsonb_typeof(t.content -> 'facts') = 'array'
     and exists (
           select 1
             from jsonb_array_elements(t.content -> 'facts') as listed(fact)
             join fuller f on f.locale = t.locale::text and f.before = fact ->> 'value'
         )
  returning t.block_id
)
update blocks
   set version = version + 1
 where id in (select block_id from changed);

update blocks b
   set deleted_at = now(),
       version = version + 1
  from pages p
 where p.id = b.page_id
   and p.slug = 'about'
   and p.deleted_at is null
   and b.type = 'bento_grid'
   and b.anchor_id = 'at-a-glance'
   and b.deleted_at is null;

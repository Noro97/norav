-- =============================================================================
-- norav CMS · 0048 · The contact block tells the time in Yerevan
--
-- Written as a draft. Nothing here is live until a release publishes it.
--
-- Under its body, the contact block draws the time where the owner is and how
-- far it runs ahead of the reader's (S20). The clock and the difference come
-- from the profile's time zone and the reader's device; the words are copy:
-- the line's label, and three ways to compare, where {gap} becomes the
-- difference. The home page and /contact each hold the block, in English and
-- Russian.
--
-- Each field is set only where it is still empty, and a row with nothing
-- empty isn't written at all, so a second run or an edit made since changes
-- nothing, and a database with no site has nothing to set.
-- An empty field counts as unset: the admin can save one empty before this
-- runs, since the form has the fields from the code's merge on.
-- =============================================================================

with copy (locale, key, value) as (
  values
    ('en', 'timeLabel',  'Time in Yerevan'),
    ('en', 'timeAhead',  '{gap} ahead of you'),
    ('en', 'timeBehind', '{gap} behind you'),
    ('en', 'timeSame',   'the same as yours'),
    ('ru', 'timeLabel',  'Время в Ереване'),
    ('ru', 'timeAhead',  'на {gap} позже, чем у вас'),
    ('ru', 'timeBehind', 'на {gap} раньше, чем у вас'),
    ('ru', 'timeSame',   'как у вас')
),
missing as (
  select t.block_id, t.locale, jsonb_object_agg(copy.key, copy.value) as fields
    from block_translations t
    join blocks b on b.id = t.block_id
    join pages p on p.id = b.page_id
    join copy on copy.locale = t.locale
   where p.slug in ('home', 'contact')
     and b.type = 'contact_cta'
     and b.deleted_at is null
     and coalesce(t.content ->> copy.key, '') = ''
   group by t.block_id, t.locale
)
update block_translations t
   set content = t.content || missing.fields
  from missing
 where t.block_id = missing.block_id
   and t.locale = missing.locale;

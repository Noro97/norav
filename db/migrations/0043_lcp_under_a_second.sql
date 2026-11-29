-- =============================================================================
-- norav CMS · 0043 · LCP under a second
--
-- /work/norav gives the home page's LCP as 1.3 s, S5's measurement on version
-- 28. Version 34 measures 0.94 s live (Lighthouse 13.6.0, mobile preset, median
-- of 3, 2026-11-28). It becomes a bound, "<1s", like the floors beside it, in
-- the metric and in the outcome's sentence, in English and Russian. The owner
-- chose it on 2026-11-29.
--
-- It touches only those two fields and does nothing where the old wording is
-- gone. A second run, or a database with no site, changes nothing.
-- =============================================================================

update block_translations t
   set content = jsonb_set(
         t.content,
         '{metrics}',
         (select jsonb_agg(
                   case
                     when metric ->> 'label' = c.label and metric ->> 'value' = c.old_value
                       then jsonb_set(metric, '{value}', to_jsonb(c.new_value))
                     else metric
                   end
                   order by position)
            from jsonb_array_elements(t.content -> 'metrics') with ordinality as m(metric, position))
       )
  from blocks b
  join pages p on p.id = b.page_id
 cross join (values ('en', 'LCP on mobile, home page', '1.3s', '<1s'),
                    ('ru', 'LCP на мобильном, главная', '1,3 с', '<1 с')) as c(locale, label, old_value, new_value)
 where t.block_id = b.id
   and t.locale = c.locale
   and p.slug = 'work/norav'
   and b.type = 'case_study'
   and b.deleted_at is null
   and jsonb_typeof(t.content -> 'metrics') = 'array'
   and exists (
         select 1 from jsonb_array_elements(t.content -> 'metrics') as m(metric)
          where metric ->> 'label' = c.label and metric ->> 'value' = c.old_value
       );

update block_translations t
   set content = jsonb_set(t.content, '{outcome}', to_jsonb(replace(t.content ->> 'outcome', c.old_text, c.new_text)))
  from blocks b
  join pages p on p.id = b.page_id
 cross join (values ('en', 'with LCP at 1.3 seconds.', 'with LCP under a second.'),
                    ('ru', 'LCP — 1,3 секунды.', 'LCP — меньше секунды.')) as c(locale, old_text, new_text)
 where t.block_id = b.id
   and t.locale = c.locale
   and p.slug = 'work/norav'
   and b.type = 'case_study'
   and b.deleted_at is null
   and strpos(t.content ->> 'outcome', c.old_text) > 0;

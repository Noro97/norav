-- =============================================================================
-- norav CMS · 0047 · Each number links to its proof, and each role has dates
--
-- Written as a draft. Nothing here is live until a release publishes it.
--
-- The home page's numbers each link to the page that proves them, and /about
-- draws the roles on one time axis (S19). Neither is copy. A number's `href`
-- isn't translated, so it goes in the English row alone. A role's `start` and
-- `end` live in the entry's own data, as its stack does, and come from
-- docs/plan/facts.md. The current role has no end.
--
-- A number is matched by its place, its value and its suffix, so a strip
-- reordered or rewritten since 0034 gets no link meant for another number.
-- Each field is set only where it is still unset, so a second run, an edit
-- made since, or a database with no site changes nothing. A link or a date
-- cleared in the admin is saved as '' and counts as set, so it stays cleared.
-- =============================================================================

do $$
declare
  proof record;
begin
  for proof in
    select *
      from (values
             (0, '8',  '+',  '/about'),
             (1, '10', 'M+', '/about'),
             (2, '50', 'K+', '/about'),
             (3, '70', '+',  '/work/proof')
           ) as v (place, value, suffix, href)
  loop
    update block_translations t
       set content = jsonb_set(t.content, array['stats', proof.place::text, 'href'], to_jsonb(proof.href::text))
      from blocks b
      join pages p on p.id = b.page_id
     where t.block_id = b.id
       and t.locale = 'en'
       and p.slug = 'home'
       and b.type = 'impact_strip'
       and b.deleted_at is null
       and t.content #>> array['stats', proof.place::text, 'value'] = proof.value
       and t.content #>> array['stats', proof.place::text, 'suffix'] = proof.suffix
       and not ((t.content #> array['stats', proof.place::text]) ? 'href');
  end loop;
end
$$;

update entries e
   set data = e.data || jsonb_strip_nulls(jsonb_build_object('start', d.start, 'end', d.finish))
  from (values
         ('fendr',            '2026-09', null::text),
         ('proof-app',        '2025-11', '2026-06'),
         ('vizogen',          '2025-09', '2026-02'),
         ('mts-web-services', '2024-02', '2025-06'),
         ('appfox',           '2023-09', '2024-01'),
         ('tirsoft-lead',     '2020-05', '2023-09'),
         ('tirsoft-frontend', '2018-08', '2020-05')
       ) as d (slug, start, finish)
 where e.collection = 'experience'
   and e.slug = d.slug
   and e.deleted_at is null
   and not (e.data ? 'start')
   and not (e.data ? 'end');

-- =============================================================================
-- norav CMS · 0046 · The queue and contract diagrams
--
-- Written as a draft. Nothing here is live until a release publishes it.
--
-- /work/proof's case study draws the judging queue, before and after, and
-- /work/nova-prism's draws the API contract (S16). As in 0045, the drawings
-- and their labels are the site's (src/diagrams/); a row only names its
-- drawing and gives the line under it. `diagram` isn't translated, so it goes
-- in the English row alone, and the caption in both.
--
-- It sets each field only where it is still unset, so a second run, an edit
-- made since, or a database with no site changes nothing.
-- =============================================================================

update block_translations t
   set content = t.content || jsonb_build_object('diagram', d.diagram)
  from blocks b
  join pages p on p.id = b.page_id
  join (values
         ('work/proof',      'judging-queue'),
         ('work/nova-prism', 'api-contract')
       ) as d (slug, diagram) on d.slug = p.slug
 where t.block_id = b.id
   and t.locale = 'en'
   and b.type = 'case_study'
   and b.deleted_at is null
   and not (t.content ? 'diagram');

update block_translations t
   set content = t.content || jsonb_build_object('diagramCaption', c.caption)
  from blocks b
  join pages p on p.id = b.page_id
  join (values
         ('work/proof',      'en', 'How the phone gets its verdict, before and after the queue'),
         ('work/proof',      'ru', 'Как телефон получает вердикт: до очереди и после'),
         ('work/nova-prism', 'en', 'The contract the API registers its routes from'),
         ('work/nova-prism', 'ru', 'Контракт, по которому API регистрирует маршруты')
       ) as c (slug, locale, caption) on c.slug = p.slug
 where t.block_id = b.id
   and t.locale = c.locale
   and b.type = 'case_study'
   and b.deleted_at is null
   and coalesce(t.content ->> 'diagramCaption', '') = '';

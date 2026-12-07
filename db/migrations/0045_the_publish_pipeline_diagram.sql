-- =============================================================================
-- norav CMS · 0045 · The publish pipeline diagram
--
-- Written as a draft. Nothing here is live until a release publishes it.
--
-- /work/norav's case study draws how a publish reaches the page (S15). The
-- drawing and its labels are the site's (src/diagrams/); the row only names it
-- and gives the line under it. `diagram` isn't translated, so it goes in the
-- English row alone, and the caption in both.
--
-- It sets each field only where it is still unset, so a second run, an edit
-- made since, or a database with no site changes nothing.
-- =============================================================================

update block_translations t
   set content = t.content || jsonb_build_object('diagram', 'publish-pipeline')
  from blocks b
  join pages p on p.id = b.page_id
 where t.block_id = b.id
   and t.locale = 'en'
   and p.slug = 'work/norav'
   and b.type = 'case_study'
   and b.deleted_at is null
   and not (t.content ? 'diagram');

update block_translations t
   set content = t.content || jsonb_build_object(
         'diagramCaption',
         case t.locale
           when 'en' then 'How a publish reaches the page'
           else 'Как публикация попадает на страницу'
         end)
  from blocks b
  join pages p on p.id = b.page_id
 where t.block_id = b.id
   and t.locale in ('en', 'ru')
   and p.slug = 'work/norav'
   and b.type = 'case_study'
   and b.deleted_at is null
   and coalesce(t.content ->> 'diagramCaption', '') = '';

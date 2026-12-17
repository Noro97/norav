-- =============================================================================
-- norav CMS · 0075 · The home page hides its four claims
--
-- Nothing here is live until the next release publishes it. The owner asked
-- on 2026-12-17 to take off the home page the lines that all lead to About:
-- the four claims under the case studies, three of which link to /about and
-- the fourth to /work/proof, which is unpublished. The section is hidden, not
-- deleted (blocks are kept, CLAUDE.md), so the CMS can show it again, in both
-- languages, with one switch.
--
-- Only a visible claims section on the home page changes, so a second run
-- changes nothing.
-- =============================================================================

update blocks
   set is_visible = false,
       version = version + 1
  from pages page
 where page.id = blocks.page_id
   and page.slug = 'home'
   and blocks.type = 'impact_strip'
   and blocks.is_visible
   and blocks.deleted_at is null;

-- =============================================================================
-- norav CMS · 0052 · The home page's case studies as cards
--
-- Written as a draft. Nothing here is live until a release publishes it.
--
-- Milestone 4 shows the three case studies on the home page as large cards
-- (docs/plan/milestone-4.md; S28). A work list now has a layout, rows or cards,
-- rows by default; this sets the home page's case-study list, the one anchored
-- `case-studies`, to cards. Its other settings, its pages and its words in every
-- language stay as they are, and so does every other list: the demos, and
-- `/work`'s own case-study list, which S30 redraws. Each card shows its page's
-- first figure, or its diagram, so no picture needs choosing here.
--
-- The version goes up by one, so an editor holding the block from before gets
-- a conflict rather than writing rows back over it.
--
-- A second run finds the list drawing cards already and changes nothing. A
-- database whose home page has no list anchored `case-studies` is left as it was.
-- =============================================================================

update blocks b
   set settings = b.settings || '{"layout": "cards"}'::jsonb,
       version = b.version + 1
  from pages p
 where p.id = b.page_id
   and p.slug = 'home'
   and b.type = 'work_index'
   and b.anchor_id = 'case-studies'
   and b.deleted_at is null
   and b.settings->>'layout' is distinct from 'cards';

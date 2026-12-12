-- =============================================================================
-- norav CMS · 0049 · Six block types nothing places
--
-- Step one of removing `capabilities`, `proof_detail`, `kit_process`,
-- `kit_cta_banner`, `kit_compare_table` and `kit_tool_stack` (S23). Their rows go
-- first and the code follows in a later PR, because publish validates every live
-- block against the registry.
--
-- No published page holds one of them, so the next publish changes no page. A
-- block's translations hang off its row, so deleting the row takes it away in
-- every language; the translations stay, for a restore of an older version to
-- find.
--
-- A row already deleted keeps its date, so a second run changes nothing.
-- =============================================================================

update blocks
   set deleted_at = now()
 where deleted_at is null
   and type in (
     'capabilities',
     'proof_detail',
     'kit_process',
     'kit_cta_banner',
     'kit_compare_table',
     'kit_tool_stack'
   );

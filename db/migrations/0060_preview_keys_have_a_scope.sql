-- =============================================================================
-- norav CMS · 0060 · A preview key can belong to one page
--
-- The preview beside the editor holds a key for as long as it is open, renewing
-- it every few minutes and dropping it when it closes. Such a key names the
-- page it was opened for in `scope`, a page slug or a post's address: the
-- draft it shows is that page's, and every other page is what the site
-- publishes. A key from the Preview button has no scope and shows the whole
-- draft, for thirty minutes, as before.
-- =============================================================================

alter table preview_tokens
  add column scope text,
  add constraint preview_tokens_scope_is_a_path
    check (scope is null or scope ~ '^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)*$');

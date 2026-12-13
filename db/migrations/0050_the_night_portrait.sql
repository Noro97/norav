-- =============================================================================
-- norav CMS · 0050 · The night portrait
--
-- The owner picked comp B, "Night portrait", on 2026-12-13 (D5). Its three
-- colours: coral for actions, 6.55:1 on the ground, with the ground's own
-- colour as the label on a coral button, 6.55:1 too; green for the
-- open-to-work dot, 9.78:1; and the photo's own background as the ground.
-- Publish derives every other token from these three, comp B's table
-- included: ink #F1EEE8, secondary ink #A7ABB8, raised #171C2A.
--
-- It replaces the saved theme, the green on deep navy of 0038, and publishes
-- nothing: the site changes at the release. A second run writes the same
-- values. A database with no site yet is left as it was.
-- =============================================================================

do $migration$
begin
if not exists (select 1 from blocks where type = 'hero' and deleted_at is null) then
  return;
end if;

insert into settings (key, value)
values ('theme', $json${
  "accent": "#FF6A4D",
  "secondary": "#6FD08C",
  "background": "#0F131E"
}$json$::jsonb)
on conflict (key) do update set value = excluded.value;
end
$migration$;

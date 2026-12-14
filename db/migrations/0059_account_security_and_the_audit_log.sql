-- =============================================================================
-- norav CMS · 0059 · Two-factor sign-in, sessions and the audit log
--
-- 1. Two-factor sign-in with one-time codes (TOTP). `totp_secret` (0002) holds
--    the secret, encrypted with a key from the environment. It is set while
--    enrolling and counts only once `totp_enabled_at` says the person confirmed
--    a code. `totp_last_step` is the time step of the last code taken, so the
--    same code can't be used twice.
--
-- 2. Recovery codes, each kept as a SHA-256 and spent once.
--
-- 3. The step between a right password and a code: a short-lived challenge,
--    found by the digest of a cookie, that counts its own wrong codes.
--
-- 4. Sessions say roughly where they were opened, from the host's own headers,
--    and count their writes in a window, so a runaway script is stopped by the
--    database rather than by memory serverless functions don't share.
--
-- 5. The audit log is read by item, newest first.
-- =============================================================================

alter table admin_users
  add column totp_enabled_at timestamptz,
  add column totp_last_step  bigint,
  add constraint admin_users_totp_needs_secret
    check (totp_enabled_at is null or totp_secret is not null);

create table recovery_codes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references admin_users(id) on delete cascade,
  code_hash   text not null unique,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index recovery_codes_unused_idx on recovery_codes (user_id) where used_at is null;

create table login_challenges (
  token_hash  text primary key,
  user_id     uuid not null references admin_users(id) on delete cascade,
  ip          inet,
  user_agent  text,
  location    text,
  attempts    integer not null default 0 check (attempts >= 0),
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
create index login_challenges_user_idx on login_challenges (user_id);

alter table sessions
  add column location            text,
  add column write_window_start  timestamptz,
  add column writes              integer not null default 0 check (writes >= 0);

create index audit_log_entity_idx on audit_log (entity_type, entity_id, created_at desc)
  where entity_id is not null;

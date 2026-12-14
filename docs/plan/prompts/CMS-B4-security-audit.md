# CMS B4: account security and the audit log

Track B, stage 4 of 5. Read `docs/plan/cms-roadmap.md` first. Starts after B3 merges. The owner is the only user (2026-12-14), so build no roles and no invitations.

## Goal

Signing in is protected by a second factor. The owner can see and end their sessions, and change their password in the admin. Every change ever made can be read in one place.

## Scope

**Account screen**, new, under `components/admin/`
- [ ] Change password: the current password plus a new one, with scrypt as in `password.ts`. Every other session is signed out.
- [ ] Sessions:
  - device or browser, coarse location from the IP if one is already stored (no lookup service), and created and last-seen times;
  - revoke one, or "sign out everywhere else".
- [ ] Two-factor sign-in with TOTP (RFC 6238), built on `node:crypto`. Don't add a dependency.
  - Enrolment shows the secret and an `otpauth://` link. A QR code is shown only if it can be drawn without a new dependency.
  - Confirm with one code before turning it on.
  - Ten recovery codes, stored hashed and shown once.
  - Use `admin_users.totp_secret`, encrypted at rest with a key from the environment. Owner step: the owner adds that key, so ask once at this point.
  - Login asks for the code when two-factor is on. Throttle code attempts the way passwords are throttled.

**Hardening**
- [ ] Rate-limit writes per session in the database, since serverless memory isn't shared. A generous limit is fine: the aim is to stop a runaway script, not the owner.
- [ ] Check the session cookie's flags: `HttpOnly`, `Secure` in production, `SameSite`, and the 30-day expiry.
- [ ] Add a content security policy for the admin that TinyMCE and the A4 preview frame still work under.

**Audit log screen**
- [ ] A timeline of `audit_log`, newest first:
  - filter by kind (content, publish, media, auth), by date and by item;
  - each entry links to its item;
  - "what changed" comes from the matching revision, where there is one.
- [ ] B1's failed audit and purge records appear here.
- [ ] Auth rows show sign-ins, failures, two-factor changes and session revokes.

**Owner step:** turning two-factor on is the owner's own action in the admin. Sessions test on `dev:local` with a local account, and never enter the owner's password or codes.

## Done when

- Every box is ticked.
- The CMS and schema checks pass, with tests for:
  - TOTP against the RFC 6238 test vectors;
  - recovery codes;
  - the login flow with two-factor;
  - session revoke;
  - the write limit.
- Run the `ecc:security-reviewer` agent on the diff and fix what it finds.
- There are screenshots from `dev:local`.
- The PR is open with `merge-when-green`.
- When it merges, start B5.

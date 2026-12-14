# CMS B4: two-factor sign-in, sessions, password and the audit log

**Status:** 2026-12-14.

**Changed.**
- Account, a new screen opened from the email at the foot of the sidebar:
  - **Two-factor sign-in** on TOTP (RFC 6238, SHA-1, six digits, 30 s, one step either side), on `node:crypto` with no dependency.
    - Setup asks for the password, then shows a QR code, an `otpauth://` link and the key in groups of four, and turns on after one matching code.
    - It then shows ten recovery codes once, with copy, download and an "I've saved these" check. The screen counts as unsaved until then, so leaving asks first.
    - The secret is sealed with AES-256-GCM under `TOTP_ENCRYPTION_KEY`, with the account id as associated data. Recovery codes are stored as SHA-256 hashes, about 78 bits each. A used step is remembered, so one code can't sign in twice.
    - The embedded database has a fixed development key, so two-factor can be tried on a laptop. A production build and Vercel never get that key.
    - The QR code is drawn by `lib/qr.ts` (byte mode, level M, versions 1–13). CoreImage decoded its output exactly at every version.
  - **Sign-in** asks for a code after the password when two-factor is on. The password step leaves a challenge: a row plus an httpOnly cookie on `/api/auth`, lasting 5 minutes or 5 tries. Codes are throttled per account, five in 15 minutes.
  - **Sessions** lists each browser by name, with its address, its place from Vercel's city and country headers (no lookup service) and when it signed in and was last seen. You can end one, or every session but this one.
  - **Changing the password** needs the current one, refuses an unchanged one, and signs out every other session along with any sign-in still waiting for its code.
  - New recovery codes and turning two-factor off need the password and a code.
- The Audit log is a new screen under Site.
  - It lists every row of `audit_log`, newest first and grouped by day, 50 at a time. It filters by kind (content, publishing, media, sign-in), by date and by item ("only this").
  - Each entry links to its item and says in a sentence what happened.
  - "What changed" diffs the revision kept for a save against the next one, or against the current state.
  - B1's failed audit writes and purges show as problems, under the item they were about.
  - Sign-in rows cover sign-ins, failures at the password or the code, two-factor changes, password changes and session revokes.
- Hardening:
  - Writes are limited per session in the database: 600 in 10 minutes, counted in the same UPDATE that touches the session. Over the limit, the answer is 429 with Retry-After. Reads aren't counted.
  - The session cookie is now SameSite=Strict, and still HttpOnly, Secure in production, `/` and 30 days.
  - The admin has a CSP with a nonce per request: `'strict-dynamic'`, `object-src 'none'`, frames of the site's origins, Blob uploads in `connect-src`, and `frame-ancestors 'self'`. It also sends a Permissions-Policy.
  - Every attempt at a password or a code is counted before it's checked, so a parallel burst gets five tries, not fifty.
  - `clientIp` falls back to loopback for a forwarded value that isn't an address.
- Migration 0059: `admin_users.totp_enabled_at` and `totp_last_step`, `recovery_codes`, `login_challenges`, `sessions.location`, `writes` and `write_window_start`, and an index on `audit_log` for one item's history.
- The runbook's backup now also leaves out `recovery_codes` and `login_challenges`. `cms/DEPLOY.md` lists `TOTP_ENCRYPTION_KEY`.

**Checked.**
- CMS typecheck, tests (63 files, 490) and build, plus the build under `next start`. `npm --prefix db test` (393).
- The site's tsc, lint, tests (1486), build (with `VITE_CMS_URL`), `size:check` and `chunks:check`. The site isn't changed.
- New tests:
  - TOTP against the RFC 6238 vectors for SHA-1, SHA-256 and SHA-512, HOTP against RFC 4226, and base32 against RFC 4648.
  - Recovery codes and the sealed secret.
  - The sign-in flow with two-factor (11): cookie flags, enrolment, replay, a code alone refused, a recovery code once, the throttle, a parallel burst, the challenge's expiry, turning off, and new codes that need a code.
  - Account (7): sessions with device and place, revoke one, this session and someone else's refused, sign out everywhere else, password change, the password throttle, and the write limit.
  - The audit log (11), the QR code's structure, CSP and user agent, and `#/audit` and `#/account`.
- The `ecc:security-reviewer` found nothing critical or high. Its two medium findings are fixed:
  - Attempts were checked before they were counted.
  - New recovery codes needed only the password.
  - So are three of its lows: challenges outlived a password change, the embedded key could reach a production build, and a forwarded value that wasn't an address broke the `inet` columns.
- The React review's focus, stale-response, date-typing and download findings are fixed.
- A general code review found that "what changed" would have been empty on PostgreSQL. `pg` reads a timestamp as a Date, which keeps milliseconds, so a revision stamped `.123456` sorted after its own `.123` and was diffed against itself. PGlite's `now()` has no microseconds, so the tests couldn't see it. The times are now read as text, and a test with microseconds fails on the old query. It also fixed the labels of rows written without an id: a collection reorder, a copied or discarded page, a purge of a replaced file, and a file in the trash, which now links to the trash.
- On `dev:local` with a local account (the embedded database only), in the shared notes folder under `b4-screenshots`: setup with the QR code, recovery codes, the code step at sign-in, a wrong code, signing in with a recovery code, the audit log and "what changed" at 1440 px, and Account, new recovery codes and the audit log at 375 px. No CSP violations; TinyMCE loads under the policy in dev and under `next start`. The kind filter overflowed at 375 px and the setup steps had lost their numbers; both fixed.

**Production.**
Ran through the runbook before the merge, after A3 confirmed that it had no production step and no migration:
- Backup to `~/Desktop/norav-content-2026-12-14-b4.dump`. It now also leaves out `recovery_codes` and `login_challenges`.
- Rehearsal on a restored copy: 0059 applied, then a dry run of 0 changes with checksum `317a013f…`.
- 0059 applied to production. Health shows 59 migrations and published version 47.
- The production dry run matched the rehearsal. Nothing was released, since the content didn't change.

**Left.**
- **Owner:** add `TOTP_ENCRYPTION_KEY` (`openssl rand -base64 32`) to the CMS's Vercel environment and redeploy, then turn two-factor on in Account. Until then Account says setup is off.
- The review's remaining lows:
  - Failed sign-ins with made-up emails each write an audit row.
  - The audit queries join on `id::text`, which no index serves; fine at this size.
  - The sealed secret has a version but no key id, so a new key means turning two-factor off and on.
- B3's leftovers are still open: each page's revision is written outside the update's transaction, and the cron route has no rate limit beyond its secret.
- The editor under the CSP on `cms.norav.dev` waits for the owner's first sign-in, since sessions don't sign in to production: open a post with the console open.
- The backup stays on the Desktop until that sign-in, then goes (runbook step 9).

**After the merge.** #227 merged and Vercel deployed it. On `cms.norav.dev`, health shows 59 migrations and version 47, the admin is served with the nonce CSP and all 16 of its scripts carry the nonce, and the sign-in page loads with an empty console.

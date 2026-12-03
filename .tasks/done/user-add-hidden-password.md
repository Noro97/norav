# `user:add` hides the password

**Status:** done, 2026-12-03. Nothing ran on production.

**Origin:** the owner asked for the Tech debt register item "`npm run user:add` shows the password as it's typed", worked through ECC: `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `ecc:security-reviewer`, then `/ecc:learn-eval`.

## What changed

- **`cms/src/lib/password-prompt.ts`**, new:
  - `askHidden` reads one line with `node:readline` in terminal mode. Raw mode stops the terminal echoing keys. readline's own redraws go to a stream that discards them, with `historySize: 0`.
  - Ctrl-C, Ctrl-D and empty piped input refuse with "Cancelled. Nothing changed." `rl.close()` turns raw mode off before every resolve or reject.
  - `askNewPassword` checks the password, then asks "Same password again:" on a terminal only. Piped input is read once.
  - `checkNewPassword` keeps the 12-character minimum and refuses control characters. Tab and Escape land in the line, and the sign-in form can't take them.
  - `checkPasswordFlag` refuses `--password` for the live account.
- **`cms/scripts/create-user.mts`** uses them. The logic lives in `src/lib` for two reasons: `cms/tsconfig.json` includes `**/*.ts`, which doesn't match `.mts`, and vitest only runs `src/**/*.test.ts`.
- **Docs:** `docs/plan/runbook-publish.md` ("Forgot the CMS password"), `cms/DEPLOY.md` and `cms/README.md`.

## Decided without asking (D22)

- **Ask twice on a terminal.** A typo nobody saw would re-password the live account to something nobody knows.
- **Keep `--password` for the embedded database, and refuse it with `--production`.** npm 11 prints the command line back with its arguments, and the shell and `ps` see it too. The runbook never used it.
- **Keep sending the owner to the Mac's Terminal app, with a new reason.** A session can read the app's Terminal panel, and a password typed at the shell prompt by mistake would show there.
- **No dependency.** readline with a muted output, chosen over handling raw keys by hand (escape sequences, split UTF-8) and over readline's private `_writeToOutput`.

## TDD evidence

| Stage | Commit | Evidence |
| --- | --- | --- |
| RED | `b91b2fa` | The module didn't exist. Against a stand-in that behaved like the old prompt, 9 of 15 failed, and the screen read `Password: correct horse battery staple` |
| GREEN | `da8a670` | 15 of 15, on Node 26 and on Node 20.20.2 |
| RED | `ff4202d` | 7 failed: the Tab case, and `checkNewPassword` and `checkPasswordFlag`, which didn't exist |
| GREEN | `cddfc97`, `5dd1e97` | 21 of 21 on both Nodes. `5dd1e97` swapped a regex for a character check, because `next build` lints with `no-control-regex` |

## Review

`/ecc:code-review` found nothing above LOW. Its one LOW: the question goes to stdout, so with stdout redirected and stdin still a terminal it isn't seen. That's as before, and it leaks nothing.

`ecc:security-reviewer` found no CRITICAL or HIGH.

| Finding | Severity | Done |
| --- | --- | --- |
| `--password` is printed back by npm, which the docs didn't say | MEDIUM | Refused with `--production`; the docs say it |
| Tab and invisible line edits are stored | LOW | Control characters refused. Left-arrow and Ctrl-U edits stay possible; the second prompt catches them unless repeated identically |
| `.length` counts UTF-16 units, and `hashPassword` applies NFKC after the check | LOW | Left: the check was the same before |
| Piped input has no confirmation; a lone `\r` ends the line | LOW | Left: documented |
| `arg()` takes the next token whatever it is | LOW | Left: unchanged and leaks nothing |

## What `/ecc:learn-eval` kept

- **`CLAUDE.md`:** `npm ci` before a session's first check, promoted on its third time in `RETRO.md`. The zsh notes (quoted globs, no `PIPESTATUS`, no `timeout`), promoted on their second time.
- **`RETRO.md`:** the CMS is linted only by its build; a RED that can't compile proves little; npm prints a script's arguments back.
- **`RETRO.md` Tool notes:** a throwaway embedded database for CMS scripts; how GateGuard refuses.
- **No skill.** The pty recipe is narrow, so it's a tool note. Nothing about the owner was new for the auto-memory, and no memory entry was found stale.

## How it was verified

- **CMS:**
  - `npm --prefix cms test`: 18 files, 139 tests.
  - `password-prompt.test.ts` on Node 20.20.2 too: 21 tests.
  - `npm --prefix cms run typecheck` and `npm --prefix cms run build`.
- **Site:** `npx tsc --noEmit`, `npm run lint`, `npm test` (450 tests) and `npm run build` (26 routes prerendered). The first run failed because local `node_modules` lacked `satori` and `@fontsource/inter`, which the lockfile has. `npm ci` fixed it.
- **The script itself,** driven through a real pseudo-terminal with Python's `pty`, run from a scratch folder:
  - The embedded database lived in a scratch `.pglite`, with `db/` linked beside it. `cms/.pglite` and `cms/.env` were untouched.
  - Matching entries created the account.
  - Differing entries, Ctrl-C, a short password and a Tab each refused with exit 1.
  - The typed password never appeared on screen.
  - `stty` showed `echo` on afterwards.
- **Piped input, empty piped input and `--password`** were run against the same database. The stored scrypt hashes verified against the typed password.
- **`--production --password`** was run with `DATABASE_URL` pointed at an unreachable `127.0.0.1:1`. It refused before any query.
- **Production:** `curl https://cms.norav.dev/api/health` returned ok, version 35, 43 migrations. Nothing here runs in the site or the CMS app.

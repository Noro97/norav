# `user:add` hides the password

**Status:** in progress, 2026-12-03.

**Origin:** the owner asked for the Tech debt register item "`npm run user:add` shows the password as it's typed", worked through ECC.

## What's being done

- The password prompt in `cms/scripts/create-user.mts` stops echoing what's typed.
- The runbook, `cms/README.md` and `cms/DEPLOY.md` say what the prompt now does.
- The Tech debt register entry goes.

## How it'll be verified

- A vitest test of the prompt with injected streams, red before the change and green after.
- `npm --prefix cms run typecheck`, `npm --prefix cms test`, `npm --prefix cms run build`, and the site's checks from the Definition of done.
- `npm --prefix cms run user:add` run by hand against the embedded database in a pseudo-terminal, with the output checked for the typed password.

# Publish runbook

How production content changes. **Sessions run this themselves (D21).** The owner keeps accounts, passwords and environment variables, and reviews new copy once (D23).

## The order

1. **Bring the main checkout up to date.** The scripts read `.env` files that only exist there.
   ```bash
   git -C ~/Desktop/projects/webapp pull --ff-only
   ```
   ```bash
   npm --prefix ~/Desktop/projects/webapp/cms ci
   ```
   ```bash
   npm --prefix ~/Desktop/projects/webapp/db ci
   ```
   If that checkout isn't on `main`, or has changes other than the untracked `norav-logo.svg`, stop and report it. A session isolated in a worktree is refused any git command there: ask the owner for the pull, and run the rest as written once it's done.
2. **Note `publishedVersion` and take a backup,** as below. That's the rollback point.
3. **Rehearse.** Restore the backup into a private Postgres, as below, and apply the migrations there. Point `DATABASE_URL` at it and run `npm run release:production -- --dry-run` from your worktree's `cms/`.
4. **Read the dry run.** Validation checks shape, not truth, so this list is the only check on what goes live. Every change must be one you expected, and new copy must be what the owner approved. If not, stop and report it (G2). Each language's pages are compared by slug, as `locales.ru.pages[lab/globe]`, so a page added or taken off is one line (since 2026-12-15; before, it shifted every page after it by index). Every other list is compared by position. A dry run that opens with "Russian may be behind English" lists each place where English changed since the live version and Russian, worded on its own, didn't (since S21): Russian would go on showing the old line there. It never stops the release. Change the Russian rows in the same migration, or say in the PR why the old Russian still holds.
5. **Apply the migrations** to production, as below.
6. **Dry-run production:**
   ```bash
   npm --prefix ~/Desktop/projects/webapp/cms run release:production -- --dry-run
   ```
   It should show the same changes and the same checksum as the rehearsal. A migration that inserts rows gives them new ids in each database, so the checksum differs: then compare the two dry runs with every UUID masked (`sed -E 's/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/<uuid>/g'`) and release the production checksum only if nothing else differs. Otherwise, stop and report it.
7. **Release that checksum:**
   ```bash
   npm --prefix ~/Desktop/projects/webapp/cms run release:production -- --expect <checksum> --note "S4: what changed"
   ```
8. **Check the result,** as below, and open the small PR that refreshes the committed snapshots. `release` reports `rebuild: not_configured`, because the deploy hook lives only on the CMS project, so merging that PR is what rebuilds the site.
9. **Delete the backup** once the result has been checked.

Until step 5, production hasn't changed. Never print a value from a `.env` file, and don't run any other `:production` script.

## How production works

- Merging to `main` deploys the site. The site bakes the latest published snapshot at build time and picks up newer ones at runtime.
- The CMS at `cms.norav.dev` is a separate Vercel project with its own database.
- Publishing writes an immutable row to `publications`. Publish validates every block against the registry and refuses a page that would render broken.
- **Validation checks shape, not truth.** It passes drafts full of claims from "Do not use" in `facts.md`. Reading what will change is the only check on that.
- The production scripts read `cms/.env` and `db/.env` in the main checkout. Worktrees don't have those files.

## Check the current state

```bash
curl https://cms.norav.dev/api/health
```

```bash
curl https://cms.norav.dev/api/public/manifest
```

```bash
npm --prefix ~/Desktop/projects/webapp/db run migrate:status
```

On 2026-11-28, production had all 40 migrations in the repo applied, with content version 32.

## Before any production change

1. Note the current `publishedVersion`. That's your rollback point.
2. Take a backup. This leaves out accounts, sessions, preview tokens, two-factor recovery codes, sign-ins waiting for a code and the audit log, so the file holds no password or code hashes:
   ```bash
   cd ~/Desktop/projects/webapp/cms && node --env-file=.env -e "require('node:child_process').execFileSync('pg_dump',[process.env.DATABASE_URL,'--format=custom','--no-owner','--no-privileges','--exclude-table-data=admin_users','--exclude-table-data=sessions','--exclude-table-data=login_attempts','--exclude-table-data=preview_tokens','--exclude-table-data=recovery_codes','--exclude-table-data=login_challenges','--exclude-table-data=audit_log','--file='+process.env.HOME+'/Desktop/norav-content-'+new Date().toISOString().slice(0,10)+'.dump'],{stdio:'inherit'})"
   ```
   It only reads production. Keep the file outside this repo, and delete it once the change has been checked. The file is named by the UTC date, which in Yerevan is still the day before until 04:00. If a file of that name is already on the Desktop, it is a backup someone kept: change the name, as S29 and S30 did with `-s29` and `-s30`, rather than overwrite it.

## Copy production for a rehearsal

The backup command above is the copy. Restore the file into a private Postgres. The restore has to clear `author_id` on `revisions` and `publications` before foreign keys go on, because `admin_users` stays behind.

Neon's schema also sets `pg_attver` on a column, which plain Postgres refuses, and a data folder in the session's scratchpad has a socket path too long for macOS. With a free port checked first (`lsof -nP -iTCP:<port> -sTCP:LISTEN`), and `$D` the backup, `$DIR` a new folder:

```bash
LC_ALL=en_US.UTF-8 initdb -D "$DIR" -U postgres --auth=trust
LC_ALL=en_US.UTF-8 pg_ctl -D "$DIR" -o "-p 55440 -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" -l "$DIR.log" start
createdb -h 127.0.0.1 -p 55440 -U postgres rehearsal
U=postgresql://postgres@127.0.0.1:55440/rehearsal
pg_restore --no-owner --no-privileges --section=pre-data -f pre.sql "$D" && grep -v 'SET (pg_attver=' pre.sql | psql "$U" -q -v ON_ERROR_STOP=1 -f -
pg_restore -d "$U" --no-owner --no-privileges --section=data "$D"
psql "$U" -c "update revisions set author_id = null; update publications set author_id = null"
pg_restore -d "$U" --no-owner --no-privileges --section=post-data "$D"
```

Then `DATABASE_URL=$U node db/scripts/migrate.mjs` and `DATABASE_URL=$U npm run release:production -- --dry-run` from the worktree. Stop it with `pg_ctl -D "$DIR" stop`.

`npm --prefix cms run pull:production` also copies production, into the embedded database. It refuses while production is behind the repository, because both sides have to be on the same migrations and the embedded one always applies all of them. To rehearse a migration that hasn't reached production, use the backup above.

## Small content edit, by the owner

1. Sign in at `cms.norav.dev`.
2. Make the edits.
3. Preview, then publish.
4. Check the result, as described below.

## Apply migrations

```bash
npm --prefix ~/Desktop/projects/webapp/db run migrate:status
```

```bash
npm --prefix ~/Desktop/projects/webapp/db run migrate
```

```bash
curl https://cms.norav.dev/api/health
```

Some migrations write content rows. **Writing them doesn't publish them**, so the live site doesn't change until the release.

## Publish

`release:production` and the CMS's Publish button run the same code. The result says whether the site rebuild started. If `rebuild` comes back `failed` or `not_configured`, the publish still succeeded, and the site picks up the content after each page load. The old copy stays in the bundle and paints first until the next deploy. `SITE_DEPLOY_HOOK_URL` is set on the CMS project, so a publish from anywhere else reports `not_configured`.

A publish with no changes comes back `unchanged: true`, and makes no new version.

## Check the result

```bash
curl https://cms.norav.dev/api/health
```

```bash
curl "https://cms.norav.dev/api/public/manifest?after=$(date +%s)"
```

`health` reads the database on every request (`no-store`). The CDN caches the manifest for 60 seconds and may serve it stale once while it fetches again (`s-maxage=60, stale-while-revalidate=600`). Read the plain URL right after a release and you may still see the old version, as on 2026-12-08. The query string skips the cache.

Once the snapshot PR has deployed, `curl https://norav.dev/content-version.json` must name the version you released. On 2026-12-15 the build behind #244 baked the version before (fixed in #245), and `/lab` answered 404 for 13 minutes.

Then load the pages you changed at desktop and 375px, with no sign-in, and read them. A browser window can't be made narrower than 500 px: resizing it to 375 leaves the page at 500 without an error. Emulate the viewport instead, with the chrome-devtools MCP's `emulate` (`375x812x2,mobile,touch`) or Puppeteer's `setViewport` with `isMobile`. Read `innerWidth` before trusting the check.

## Forgot the CMS password

The owner runs this one, never a session.

```bash
npm --prefix ~/Desktop/projects/webapp/cms run user:add:production -- --email you@example.com
```

It asks for the password twice and shows nothing as you type. Run it in the Mac's Terminal app all the same, not the Terminal panel in the Claude app: a session can read that panel, and a password typed at the shell prompt by mistake would show there. Use the email you sign in with, because any other one creates a second owner account. It should say `Password updated`, and it signs you out everywhere.

Five failed sign-ins for one email from one address lock it for up to 15 minutes after the first failure. So do twenty sign-ins from one address, right or wrong, whatever the emails. A new password doesn't lift that.

## Roll back

Every publication is kept, and **History** in the CMS lists the latest hundred. The public API serves an old one only to a request that names its checksum as well as its version.

A restore publishes an older version's content again, as a new version that names its source. Nothing is rewritten, so a restore is undone by restoring the version it replaced. It refuses a version the site can no longer render: a block type that's gone, a profile that fails today's checks, a file swept from storage.

**The owner:** sign in at `cms.norav.dev`, open **History**, and choose **Restore…** on the version to go back to. It lists what changes before anything happens.

**A session (D21)** restores with the release script, in the same order as a release, minus the migration:

1. Note `publishedVersion` and take a backup, as above.
2. Dry-run the restore. It only reads, and with no migration involved it is the rehearsal:
   ```bash
   npm --prefix ~/Desktop/projects/webapp/cms run release:production -- --restore <version> --dry-run
   ```
3. Read every line. Each change should be one the restore is meant to make. A refusal names the block or the file.
4. Release that checksum:
   ```bash
   npm --prefix ~/Desktop/projects/webapp/cms run release:production -- --restore <version> --expect <checksum> --note "Restore <version>: why"
   ```
5. Check the result, as above, and open the snapshot PR, since a session's release reports `rebuild: not_configured`.

**Afterwards, the drafts still hold what the restore took off the site.** The next release's dry run starts with "Version N is a restore of version M", and the Publish button asks first. Fix the drafts before that release, or it puts the content back.

Don't restore on production to try it out. The embedded database (`npm --prefix cms run dev:local`, or `npm --prefix cms run release -- --restore <version> --dry-run`) is the place for that.

If the site itself is broken rather than its content, use Instant Rollback in the Vercel dashboard for the site project.

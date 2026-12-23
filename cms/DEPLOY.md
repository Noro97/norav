# Deploying the CMS

Two Vercel projects share this repository: the existing **site** (root
directory `.`) and a new **cms** (root directory `cms`). They are deployed
separately on purpose — publishing content must never be able to break the
portfolio's build.

Everything below needs accounts and keys that only the owner has. The code is
ready for all of it; nothing here is a code change.

## 1. Database

Neon, or any Postgres. The schema uses no extensions.

```bash
cp db/.env.example db/.env          # fill in DATABASE_URL
npm --prefix db install
npm --prefix db run migrate:status  # lists what is applied and what is pending
npm --prefix db run migrate
```

For the content, restore a backup into it first, before the migrations. The
commands are under "Copy production for a rehearsal" in
[the publish runbook](../docs/plan/runbook-publish.md); point them at the new
database. No script writes content into Postgres. `seed` and `import` put the
CMS's first content back over whatever is there, so they run on the embedded
database only.

Then make the account:

```bash
cp cms/.env.example cms/.env        # the same DATABASE_URL
npm --prefix cms run user:add:production -- --email you@example.com
```

The password is prompted for twice and isn't shown as it's typed. There is no public sign-up, and no default
account exists.

The script reads `cms/.env`, so the connection string goes in that file, not
only in Vercel. The `:production` suffix is what lets it use it: the plain
`user:add` always targets the embedded database, and refuses to run if
`DATABASE_URL` is set and the suffix is missing, or the other way round.

## 2. The CMS project

New Vercel project, same repository, **Root Directory `cms`**.

| Variable | Required | What it does |
| --- | --- | --- |
| `DATABASE_URL` | yes | Without it the app falls back to the embedded database, which on a serverless filesystem means losing everything between requests |
| `SITE_ORIGIN` | yes | The origin allowed to read the content API. `*` if unset — fine locally, wrong in production. A comma-separated list; the first entry is the site's address, which the build also bakes into the admin so `/og/…` and other public-folder paths preview from the site. Changing it takes a redeploy |
| `CMS_PUBLIC_URL` | with local media | Absolute origin, used to build URLs for uploads the CMS serves itself |
| `BLOB_READ_WRITE_TOKEN` | for uploads | Vercel Blob. Without it uploads go to the container's disk and vanish on redeploy |
| `SITE_DEPLOY_HOOK_URL` | optional | Publishing asks the site to rebuild. Without it the site still picks up new content, one page load later |
| `TOTP_ENCRYPTION_KEY` | for two-factor sign-in | 32 random bytes in base64 (`openssl rand -base64 32`), which encrypt the two-factor secret in the database. Without it, Account says setup is off. Changing it later makes the stored secret unreadable: sign in with a recovery code, turn two-factor off and set it up again |

Give it a domain — `cms.norav.dev` — and keep it out of search: the app already
sends `noindex`.

## 3. The site project

Two variables on the existing project:

- `CMS_URL` — read at build time, bakes the published snapshot into the bundle.
  `/api/chat` also reads it at runtime for the published profile. Without it there,
  the terminal's `ask` answers from the snapshot baked at the last build.
- `VITE_CMS_URL` — shipped to the browser, lets a running page pick up content
  published after the build.

Both point at the CMS origin. Redeploy to pick them up.

## 4. Check it worked

```bash
curl https://cms.norav.dev/api/health
```

```json
{ "status": "ok", "database": "reachable", "migrations": 31,
  "publishedVersion": 1, "publishedAt": "2026-11-06T09:04:07.445Z", "storage": "blob" }
```

`migrations` counts the files applied, and a brand-new database has every file in
`db/migrations`. `migrations: 0` means the runner never ran. `storage: "local"` in production
means the blob token is missing and uploads will not survive a redeploy.

Then sign in, change a word, publish, and load the site. If `rebuild` comes
back `failed` in the publish response, the deploy hook URL is wrong — the
publish itself still succeeded.

## Operating it

**Schema changes** are new files in `db/migrations`, applied with
`npm --prefix db run migrate`. Migrations are append-only; never edit one that
has shipped.

**Rolling back content**: every publish is an immutable row in `publications`, and
an older one can be put back. **History** in the admin restores a version into the
draft, after showing what it changes, and the next publish puts it live;
`npm run release -- --restore <version>` does the same from a script. A section's
earlier texts are restored from its own History. See "Roll back" in
[the publish runbook](../docs/plan/runbook-publish.md).

**Backups**: the content of record is the `publications` table. `pg_dump` of it
is enough to reconstruct the site; the rest of the schema is working state.

**Do not run the local scripts against a running local CMS.** PGlite is a
single-writer database and the scripts refuse, with an explanation, rather than
corrupting the directory.

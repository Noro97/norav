# norav.dev

Portfolio site and the custom CMS that runs it. One repository, separate deployables.

## Start here

1. Read the top of `.tasks/STATE.md` ("Current focus"). Check what it claims against the code and `curl https://cms.norav.dev/api/health`.
2. Work from `docs/plan/README.md`. It overrides older docs, including the September brief and spec.
3. Spend the session on what the owner sees. Measurements and records are a means, not the work (owner, 2026-12-14).

## Layout

| Path | What it is |
| --- | --- |
| `src/`, `api/`, `server/` | The site: Vite, React 19, Tailwind 4. `server/chat.ts` backs the terminal's `ask` command |
| `cms/` | Admin UI and content API: Next.js App Router, `pg`, Zod. Own lockfile, deployed separately |
| `db/` | PostgreSQL schema: numbered SQL migrations, tested on PGlite. Own lockfile |
| `packages/content-schema/` | Block registry and snapshot contract shared by site and CMS |
| `packages/design-tokens/` | Design tokens, source of truth for colour and type |
| `docs/plan/` | The current plan, session prompts, facts and publish runbook |
| `.tasks/` | Working state: `STATE.md`, `RETRO.md`, one short note per session in `done/` |

## Commands

```bash
# Site
npm ci
npm run dev
npx tsc --noEmit
npm run lint
npm test
npm run build
npm run size:check
npm run chunks:check
npm run prerender:check
npm run motion:check
npm run measure:live   # Lighthouse against norav.dev, after a deploy that could move the first paint

# CMS, on the embedded database
npm --prefix cms install
npm --prefix cms run dev:local
npm --prefix cms run typecheck
npm --prefix cms test
npm --prefix cms run build

# Schema tests
npm --prefix db install
npm --prefix db test
```

`.claude/launch.json` defines the `site` (5173) and `cms` (3300) dev servers, and `site-built` (4173), which serves `dist` the way Vercel does. Run `npm ci` before a session's first check: an old `node_modules` has failed in ways that looked like the change's.

## A session's checks

The owner's call on 2026-12-14. These, and nothing more unless the change asks for it:

1. `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`, `npm run size:check`, `npm run chunks:check`. If `cms/`, `db/` or `packages/content-schema/` changed, their tests too.
2. A look at the changed pages at desktop and phone width (1440 and 375 px), in English and Russian, with an empty console.
3. `npm run motion:check` only when motion changes. A blueprint's measure at many widths only when that blueprint changes.

CI runs the same checks, plus Lighthouse. Things that have bitten before, worth a glance when they apply:

- Fonts differ by machine: a fallback that fits on the Mac can wrap on a phone or on CI's Linux runner.
- Time zones differ: the Mac is in Yerevan, CI in UTC. A date the prerender formats names its zone.
- `site-built` has none of `vercel.json`'s rewrites: a link that leaves the app (`/lab/`, `/cv`, the other language) is checked on norav.dev after the merge.

The shell is zsh on macOS. Quote globs in flags (`--include='*.ts'`). Read `$?` without a pipe. There is no `timeout`.

## Rules

- **One session, one branch, one PR per stage.** Commit, push and open the PR without asking, with the `merge-when-green` label and Auto-fix on. CI merges it once every check passes. If it only works after a production step, leave the label off and merge at that point. See "Session rules" in `docs/plan/README.md`.
- **Pull the main checkout after your PR merges:** `git -C <main checkout> merge --ff-only origin/main`. The desktop app reads `.claude/settings.json` from the main checkout even in a worktree.
- **Ask the owner only what they alone can answer** (D22), in one numbered list with a recommendation for each. Decide the rest and record it in the PR. New visible copy needs the owner's yes before it publishes (G3).
- **Merging to `main` deploys the site.** Every change must render correctly with the content published right now.
- **Production goes through `docs/plan/runbook-publish.md`, and sessions run it themselves** (D21): backup, rehearsal on a copy, migration, release, check. Accounts, passwords and environment variables stay with the owner.
- **Blocks are kept, not deleted.** The owner added the CMS blocks to be used. Rebuild a block in the current design and place it; don't delete one because nothing places it (owner, 2026-12-14). Removing a block type still takes two steps: soft-delete and publish its rows, then remove the code.
- **Migrations are append-only.** Never edit one that has shipped. Number new ones after the highest in `db/migrations`, and add a test block in `db/tests/schema.test.mjs`. That file applies every migration first, so scope an old test's queries to the rows it means.
- **A CMS script's logic lives in `cms/src/lib`**, with a test in `cms/src/lib/__tests__`. `cms/scripts/*.mts` only reads, writes and prints.
- **Facts come from `docs/plan/facts.md` or from code you have read.** No invented numbers, testimonials, clients or results.
- **This repo goes public.** No secrets, phone numbers, job-search notes or employer internals in anything tracked. Don't open `.env*` files.
- **Delete rather than comment out.** No `console.log` left behind, and comments only where the reason isn't obvious.
- **Commit messages** follow the history: a plain sentence saying what is now true.

## Records

- One short note per session in `.tasks/done/`: what changed, what was checked, what's left. A few lines, not a report.
- Update "Current focus" in `.tasks/STATE.md` in a paragraph. Add to `.tasks/RETRO.md` only a lesson that will bite again.
- The auto-memory lives on this machine only, so nothing a session needs for its work may live only there.

## ECC

ECC is the `ecc@ecc` plugin, pinned in `.claude/settings.json`, with its rules in `.claude/rules/ecc/`. This file and `docs/plan/README.md` win over it: commit messages stay plain sentences, the tests needed are the ones a change asks for, plans live in `docs/plan/` and `.tasks/`, and nothing in ECC is a reason to add a dependency.

- Use `/ecc:code-review` (with `/ecc:react-review` for `.tsx`, the `ecc:security-reviewer` agent for auth, the CMS API or a migration) before the PR, and `/ecc:build-fix` for a red build. Planning agents and `/ecc:learn-eval` are optional.
- Hooks run on the `standard` profile, with `stop:desktop-notify` and `pre:bash:auto-tmux-dev` off and `ECC_SESSION_START_CONTEXT=off` (`.tasks/` is the record). GateGuard still stops destructive commands and asks for facts: give them and resend only the refused call. `config-protection` refuses edits to `eslint.config.js`.
- Agents not in use are denied in `.claude/settings.json`; delete a line to use one. Superpowers is off. The Vercel plugin's session text is off (`CLAUDE_PROJECT_ROOT=/dev/null`).
- To update ECC, change `ref` in `.claude/settings.json`, read the diff of `hooks/` and `scripts/hooks/` between the two tags, and copy the new rule folders over `.claude/rules/ecc/`.

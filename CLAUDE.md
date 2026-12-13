# norav.dev

Portfolio site and the custom CMS that runs it. One repository, separate deployables.

## Start here

1. Read `.tasks/STATE.md`, then `.tasks/RETRO.md`.
2. Check what they claim against the code and production. The tracker can lag or overclaim.
3. Work from `docs/plan/README.md`. It overrides older docs, including the September brief and spec.
4. Work through ECC, and end with `/ecc:learn-eval` so the lessons reach memory and these instructions. See "ECC" and "Memory and instructions" below.

## Layout

| Path | What it is |
| --- | --- |
| `src/`, `api/`, `server/` | The site: Vite, React 19, Tailwind 4. `server/chat.ts` backs the terminal's `ask` command |
| `cms/` | Admin UI and content API: Next.js App Router, `pg`, Zod. Own lockfile, deployed separately |
| `db/` | PostgreSQL schema: numbered SQL migrations, tested on PGlite. Own lockfile |
| `packages/content-schema/` | Block registry and snapshot contract shared by site and CMS |
| `packages/design-tokens/` | Design tokens, source of truth for colour and type |
| `docs/plan/` | The current plan, session prompts, facts and publish runbook |
| `.tasks/` | Working state: `STATE.md`, `RETRO.md`, one file per task in `active/`, `done/`, `bugs/` |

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
npm run measure:live
npm run motion:check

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

CI runs all of these on Node 26, except `measure:live`, which runs Lighthouse against norav.dev: run it after a deploy that could move the first paint, and `motion:check`, which loads `/` and `/ru/` from `site-built` in the system Chrome at four widths, with and without reduced motion, and fails on a console error, sideways scroll or a first-screen box that moves. Run it, plain and with `--hold-ms 3000`, on any change to a visual or its motion; "Checking motion" in `docs/DESIGN_SYSTEM.md` has the rest. `size:check` measures the build Vercel ships and refuses one made without `VITE_CMS_URL=https://cms.norav.dev`. `chunks:check` keeps lazy modules off the first page and each lazy chunk within its gzip budget. `.claude/launch.json` defines the `site` (5173) and `cms` (3300) dev servers, and `site-built` (4173), which serves `dist` the way Vercel does: real files, then a real 404. Use it for the empty-console and hydration checks. Change nothing a running check reads: an edit reloads the dev server's page, and a build under `site-built` left `motion:check` stalled with no error. Localhost serves files too fast to show what happens while one loads, so hold the file back (a delayed chunk, `page.route`, or a port that never answers) before calling a layout shift, a loading order or a hydration race fixed. Fonts differ by machine too: the Mac has faces that phones, Windows without Office and CI's Linux runner lack, so a fallback that matches on the Mac can fail there. Before calling a font swap fixed, lay the first screens out with only the last fallback each family names, and when CI's Lighthouse moves, read the filmstrip in its report. A row of labels that wraps, or a label in a box about its own width, breaks where the face's widths meet the box, so it moves when the face lands: S31's chips broke at 412 and 640 px, which `motion:check`'s default widths skip. When text leaves mono or gets a narrow box, run `motion:check -- --hold sofia --hold-ms 3000 --widths 360,375,390,412,640` on its pages too. Time zones differ the same way: the Mac is in Yerevan and CI in UTC, which hid a clock line that wrapped (S29) and a post date that would fail hydration (S30). A date or time the prerender formats names its zone, and text that depends on the reader's zone is checked with the zone overridden: `TZ` in a test, `Emulation.setTimezoneOverride` in Chrome. `site-built` has none of `vercel.json`'s rewrites or redirects, and `curl` never runs the click handler, so a change to a link that leaves the app (`/lab/`, `/cv`, the other language) is checked by clicking it on norav.dev after the merge: the browser has to load a document, not draw the router's NotFound.

The shell is zsh on macOS. Quote globs in flags (`--include='*.ts'`), or zsh stops with "no matches found". Read `$?` without a pipe, because zsh has no `PIPESTATUS`. There is no `timeout`: a command run under it exits 127 and prints nothing.

## Rules

- **One session, one branch, one PR.** Commit, push and open the PR without asking, with the `merge-when-green` label and Auto-fix on. CI merges it once every check passes on its latest commit. If it only works after a production step, leave the label off and merge at that point in the order. See "Session rules" in `docs/plan/README.md`.
- **Pull the main checkout after your PR merges:** `git -C <main checkout> merge --ff-only origin/main`. The desktop app reads `.claude/settings.json` from the main checkout even in a worktree, so a settings change does nothing until it lands there.
- **Install from the lockfile before the first check.** Run `npm ci` before a session's first `tsc`, test or build, in the main checkout as in a worktree. Three times an old `node_modules` lacked `@fontsource/inter` or `satori`, and the failure looked like the change's.
- **Ask the owner only what they alone can answer** (D22), in one list with a recommendation for each. Decide the rest and record it in the PR. Stop for the owner's "yes" before anything in the approval gates in `docs/plan/README.md`.
- **Merging to `main` deploys the site.** Every change must render correctly with the content that is published right now. Check it with `curl https://cms.norav.dev/api/health`.
- **Production goes through `docs/plan/runbook-publish.md`, and sessions run it themselves** (D21): backup, rehearsal on a copy, migration, release, check. Don't run any other `:production` script. Accounts, passwords and environment variables stay with the owner.
- **Migrations are append-only.** Never edit one that has shipped. Number new ones after the highest in `db/migrations`, and add a test block in `db/tests/schema.test.mjs`. That file applies every migration before its first check, so one that changes existing rows reaches every older test too: scope an old test's queries to the live rows it means.
- **Removing a block type is two steps.** Its rows are soft-deleted and published first. Only then can the code go, because publish validates every block against the registry.
- **A CMS script's logic lives in `cms/src/lib`.** `tsc`, vitest and the CMS build never see `cms/scripts/*.mts`, so a script only reads files, writes and prints, and its logic gets a test in `cms/src/lib/__tests__`.
- **Facts come from `docs/plan/facts.md` or from code you have read.** No invented numbers, testimonials, clients or results. A summary after compaction, an agent's report or a plan is not a source: read the file before you write down a date, number or path it gave you.
- **This repo goes public.** No secrets, phone numbers, job-search notes or employer internals in anything tracked. Don't open `.env*` files.
- **Delete rather than comment out.** No `console.log` left behind, and comments only where the reason isn't obvious.
- **Commit messages** follow the history: a plain sentence saying what is now true.

## ECC

Every task runs through ECC, the owner's call on 2026-12-03. ECC is the `ecc@ecc` plugin, pinned to v2.2.3 in `.claude/settings.json`, plus its rules in `.claude/rules/ecc/`. The `common` rules always load. The `typescript`, `web` and `react` rules load when the work touches matching files.

- **Plan** with the `ecc:planner` agent. `/ecc:plan` is for the owner to run. **Build** with the `tdd-workflow` skill, and **check** with `verification-loop` before the PR. **Review** with `/ecc:code-review`, adding `/ecc:react-review` for `.tsx` files and the `ecc:security-reviewer` agent for auth, the CMS API or a migration. **Repair** a red build with `/ecc:build-fix`. `/ecc:ecc-guide` lists the rest.
- **This file and `docs/plan/README.md` win over ECC.** Commit messages stay plain sentences, with no `feat:` prefixes. The tests needed are the ones the Definition of done asks for, not 80% coverage. Plans live in `docs/plan/` and `.tasks/`, not in new PRD files. ECC steps that wait for the user's confirmation don't apply here: D22 says when to ask. Nothing in ECC is a reason to add a dependency.
- **Hooks** run on the `standard` profile. Two are switched off through `env` in `.claude/settings.json`: `stop:desktop-notify`, because the app already notifies, and `pre:bash:auto-tmux-dev`, because dev servers come from `.claude/launch.json`. `ECC_SESSION_START_CONTEXT=off` keeps ECC's SessionStart hook from injecting the last session's summary from `~/.claude/session-data/`, often another worktree's: `.tasks/` is the record. GateGuard no longer asks for facts before the first edit of a file or a routine command (`GATEGUARD_EXEMPT_GLOBS`, `GATEGUARD_BASH_ROUTINE_DISABLED`): from 3 to 11 December it refused 463 calls, and each retry read the whole context again, about a tenth of the tokens the sessions read. It still stops destructive commands (`rm`, `dd`, destructive `git` and SQL) and asks for facts. Give them and resend only the refused call. `config-protection` refuses edits to `eslint.config.js`.
- **Eight ECC agents are on:** `planner`, `code-reviewer`, `react-reviewer`, `typescript-reviewer`, `security-reviewer`, `code-explorer`, and `react-build-resolver` and `tdd-guide`, which `/ecc:react-build` and `/ecc:react-test` call. `permissions.deny` in `.claude/settings.json` turns off the other 60, so their descriptions stay out of every session's context. To use one, delete its line. ECC's 376 skills and commands can't be trimmed that way: `skillOverrides` skips plugin skills, and a `Skill(...)` deny rule leaves them listed (checked on CLI 2.1.308).
- **Superpowers is off** in this project, so two plugins don't give competing process rules. `frontend-design`, `commit-commands` and the skills in `.claude/skills/` stay.
- **The Vercel plugin's session text is off.** `CLAUDE_PROJECT_ROOT=/dev/null` makes its SessionStart hooks see no Vercel project, so they add nothing. Its skills still load on demand.
- **To update ECC,** change `ref` in `.claude/settings.json`, read the diff of `hooks/` and `scripts/hooks/` between the two tags, copy the new rule folders over `.claude/rules/ecc/`, and deny any new agent the workflow doesn't use.

## Memory and instructions

Each fact has one home, and other files link to it rather than copy it. This follows ECC's `living-docs-governance` skill.

| Role | Home |
| --- | --- |
| Rules | This file, and the decisions, session rules and gates in `docs/plan/README.md` |
| Map | "Layout" above, and "Stack" in `.tasks/STATE.md` |
| Status | `.tasks/STATE.md`: focus, production, blockers, the owner's open items |
| History | `.tasks/RETRO.md` for lessons, `.tasks/done/` for what each session did, the "Decided" sections of `STATE.md` |
| The owner's preferences and private context | Claude's auto-memory for this project |

- **The auto-memory lives on this machine only.** Cloud sessions don't see it, so nothing a session needs for its work may live only there.
- **ECC's own stores are never the record.** Its session files in `~/.claude/session-data/` and its observations in `~/.local/share/ecc-homunculus/` are conveniences on this machine. The observer that would turn observations into instincts runs background `claude` calls, and it stays off.
- **Every session ends with `/ecc:learn-eval`.** "Every session keeps state" in `docs/plan/README.md` says where each result goes.
- **Promote what repeats.** When `RETRO.md` records the same lesson a second time, make it a rule in this file or in the plan, and point the lesson at the rule.
- **At each milestone,** run `/ecc:harness-audit` and check every auto-memory entry against the code, with a dated correction for anything stale. The audit's memory check looks only for `.claude/memory.md` or `docs/adr/`, and misses `.tasks/`. Don't add a copy just to satisfy it.

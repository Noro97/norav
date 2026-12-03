# ECC for every task

**Status:** done, 2026-12-03.

**Origin:** the owner asked for ECC (`github.com/affaan-m/ECC`) in this project, used for every task.

## What was installed

- **The `ecc@ecc` plugin, v2.2.3, at project scope.** `.claude/settings.json` declares the marketplace pinned to the `v2.2.3` tag (commit `c05b2d6`), not `main`, and enables the plugin. That gives every session in this repository, worktrees included, 68 agents, about 390 skills and commands, ECC's hooks and its `chrome-devtools` MCP server (`chrome-devtools-mcp@1.10.1`, fetched by `npx` on first use).
- **Rules in `.claude/rules/ecc/`,** copied from the same tag, with ECC's MIT `LICENSE`. `common` always loads. `typescript`, `web` and `react` carry `paths:` frontmatter, so they load only when the work touches matching files. The plugin can't ship rules, so they have to be copied.
- **Hook settings in `env` in `.claude/settings.json`:** `ECC_HOOK_PROFILE=standard`, which is ECC's default. `ECC_DISABLED_HOOKS=stop:desktop-notify,pre:bash:auto-tmux-dev`: the desktop app already notifies, and dev servers come from `.claude/launch.json`, while the tmux hook rewrites `npm run dev` into a tmux session. `ECC_CONTEXT_MONITOR_COST_WARNINGS=off`, because API-rate cost estimates don't apply to a subscription.
- **Superpowers is off** in this project (`false` in `.claude/settings.json`). Its session hook makes its own process skills mandatory before any reply, which competes with ECC's plan, TDD and review flow. `frontend-design` and `commit-commands` stay, because they add tools and no process rules. So do the skills in `.claude/skills/`.
- **`CLAUDE.md` has an "ECC" section:** which parts to use, and where this repository's rules win. The plan's Skills section points to it.

## Where the project wins over ECC

ECC's `common` rules conflict with this repository in five places. `CLAUDE.md` settles each one:

| ECC says | Here |
| --- | --- |
| Conventional commits (`feat:`) | A plain sentence saying what is now true |
| 80% coverage, unit, integration and E2E all required | The Definition of done in `docs/plan/README.md` |
| PRD, architecture and task-list documents before coding | `docs/plan/` and `.tasks/` |
| `/ecc:plan` waits for the user's confirmation | D22 says when to ask |
| Look for libraries to adopt first | The plan: nothing is a reason to add a dependency |

## What the review covered

- **Hooks,** read in the installed copy at `~/.claude/plugins/cache/ecc/ecc/2.2.3`, after a first pass on `main` turned out to be 62 hook files ahead of the tag. There are 24 entries in `hooks/hooks.json`, plus the sub-hooks of the Bash and PostToolUse dispatchers. Each one's profile and job was listed.
- **Network:** the only hook that opens a connection is `plan-canvas-pending`, to a loopback port. `mcp-health-check` probes configured MCP servers at their own addresses before an MCP call. The continuous-learning observer, which would start background `claude` runs, is off by default (`observer.enabled: false`). Observations stay on this machine in `~/.local/share/ecc-homunculus`.
- **Formatting:** `stop:format-typecheck` and `post:quality-gate` format only when the project has Biome or Prettier configured. This repository has neither, so they run `tsc --noEmit` and nothing else.
- **`git push`:** the push reminder and the commit-quality hook belong to the `strict` profile, so pushing and opening PRs without asking is unchanged.
- **Dependencies:** the CLI didn't install ECC's npm packages (`js-yaml`, `ajv`, `@iarna/toml`, `sql.js`), because its `package.json` sets overrides. A walk of every `require` reachable from `hooks/hooks.json`, 60 files, found no package outside Node's built-ins. Those four serve ECC's context-profile CLI, which no hook loads.

## How it was verified

- `claude plugin list`: `ecc@ecc` 2.2.3 enabled at project scope, superpowers disabled.
- `claude plugin details ecc@ecc`: about 45,000 tokens always loaded in every session.
- A headless `claude -p --model claude-haiku-5-5` run in this worktree saw about 320 `ecc:` skills and no `superpowers:` skill. Its Bash printed `standard|stop:desktop-notify,pre:bash:auto-tmux-dev|off`, and it confirmed that the `common/agents.md` rule had loaded.
- A second headless run was told to edit a scratch file without reading it first. GateGuard refused the edit with its "Fact-Forcing Gate", and the file stayed unchanged, so the hooks run.
- Nothing in `src/`, `cms/`, `db/` or `packages/` changed, so the site's checks weren't affected. CI runs them on the PR anyway.

## Memory and instructions, the owner's follow-up the same day

The owner asked for ECC's agents and rules to keep memory and instructions current. Four ECC tools did the work: `harness-audit` scored the repository, `living-docs-governance` assigned each kind of fact one home, `config-gc`'s approach was used to audit the auto-memory, and `learn-eval` became the step every session ends with.

- **The audit scored 29/49.** It found no memory, because its check looks only for `.claude/memory.md` or `docs/adr/`. This repository's durable memory is `.tasks/`, so no copy was added to satisfy it. Its other findings are out of scope here: no PR template, CODEOWNERS, Dependabot, `SECURITY.md` or Vercel step in a workflow.
- **The auto-memory was checked against the code** (it lives in `~/.claude/projects/…/memory/`, outside the repo):
  - `local-cms-publish-triggers-deploy` was wrong. `dev:local` has blanked the hook since `c92e725`, and the POST moved to `cms/src/lib/publish-run.ts`. It was corrected with a date.
  - `cv-facts-confirmed` repeated `facts.md` on Telegram and the Vizogen claim. Only the start-date and relocation line remains.
  - `redesign-2026-09-decisions` was trimmed to history: the brief's link, the list of things that don't exist, and the warning about pasted claims. Its personal context was out of date.
  - `project-skills-curated` notes the overlap with `ecc:accessibility` and `ecc:seo`. `ask-owner-with-grilling` points to the plan, which now holds the rule.
  - A new note, `owner-writes-russian`, records that replies are in Russian and the repo stays English.
  - `ask-paused` was still true (`ASK_ENABLED = false`).
- **`CLAUDE.md`** has a "Memory and instructions" section: the role table, why the auto-memory and ECC's stores are never the record, `/ecc:learn-eval` at the end of every session, promoting a lesson that repeats into a rule, and a check at each milestone. "Start here" gained a fourth step.
- **`docs/plan/README.md`**, under "Every session keeps state", says where each thing `learn-eval` keeps should go, and that only a skill in `~/.claude/skills/` needs the owner's yes.
- **This session's own `learn-eval`:** the memory-drift lesson went to `RETRO.md`. The tag-versus-`main` lesson was already there. Everything else was absorbed into the changes above.

## Left for later

- **The token cost.** ECC lists every skill in every session. If 45,000 tokens proves too much, `npx ecc-universal install --target claude-project --profile …` copies a chosen subset into `.claude/` instead of the plugin. That would put hundreds of third-party files in a public repository, so it wasn't done.
- **GateGuard adds a round trip** to the first edit of each file. If it slows sessions more than it helps, add `pre:edit-write:gateguard-fact-force` to `ECC_DISABLED_HOOKS`.
- **The main checkout** has ECC once it pulls `main` after this merges. The plugin itself is already cached on this machine.

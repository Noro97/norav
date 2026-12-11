# ECC loads less in every session

**Status:** done, 2026-12-11.

**Origin:** `/usage` put the `ecc` plugin at 16% of the owner's usage. The owner's call of 2026-12-03 stands: every task runs through ECC. So the aim was to cut what loads and is never used, not ECC's workflow. The owner approved each change below as a diff before it was made.

## What loads, and what changed

Sizes are characters the model reads at the start of a session, measured in the transcripts of the 12 latest `webapp` sessions and of two headless runs. The agent and skill lists are sent again after each compaction.

| Part | Before | After | Setting |
| --- | --- | --- | --- |
| Agent list | 68 ecc agents, 18,616 of 25,336 | 8 agents, 2,256 | `permissions.deny`, in `main` since PR #185, reaching sessions only once the main checkout was pulled |
| ECC's SessionStart context | 1,202 to 6,165 at startup, 145 to 1,205 on resume or compaction | 0 | `ECC_SESSION_START_CONTEXT=off` |
| Skill and command list | 376 ecc entries, 9,845 of a 30,000 list | unchanged | none works for a plugin |
| `common` rules, the `chrome-devtools` MCP server, the `standard` hooks | kept | kept | |
| `plan-canvas-sessions` hook | 0: it prints only when `~/.claude/plan-canvas/sessions.json` holds an open review | unchanged | |

Everything `CLAUDE.md` names stays: the eight agents, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`, `/ecc:build-fix`, `/ecc:ecc-guide`, `/ecc:learn-eval`, `/ecc:harness-audit`, `/ecc:plan` and `living-docs-governance`.

## Why PR #185 had no effect

The desktop app reads `.claude/settings.json` from the main checkout, also for a session in a worktree (the worktrees page of the Claude Code docs says so). The main checkout was four commits behind, so its file had no deny list and no GateGuard exemptions. This session's environment had the three `ECC_*` variables and neither `GATEGUARD_*` one, listed all 68 agents, and GateGuard stopped its first command. After `git -C <main checkout> merge --ff-only origin/main`, the running session dropped the 60 denied agents from its list, and GateGuard stopped asking before edits.

## What each setting was checked against

- **`Agent(<plugin>:<agent>)` deny rules shorten the agent list.** In CLI 2.1.308, the list is built by `yme`, which passes the agents through `w6s`. That drops every agent whose name equals the content of a deny rule for the Agent tool. A headless haiku run in this worktree, which reads the worktree's settings, listed only the eight agents above.
- **`skillOverrides` doesn't apply to plugin skills.** The skills page of the docs says so. In the CLI, `xEe` reads overrides for a `source: "plugin"` skill only when it is synced from claude.ai, and only from policy or flag settings. A run with `ecc:ck` set to `off`, `ecc:taste` to `user-invocable-only` and `ecc:jira` to `name-only` listed all three unchanged.
- **A `Skill(...)` deny rule doesn't shorten the skill list.** A run denying `Skill(ecc:ck)`, `Skill(ecc:taste)` and `Skill(ecc:jira)` listed all three.
- **`ECC_SESSION_START_CONTEXT=off`** makes `scripts/hooks/session-start.js` skip all four parts it injects: instincts, the last session's summary, learned skills and a project-type line. Pruning of old session files still runs. ECC's learned-skills folder and instincts were empty, so what it injected was the last session's summary from `~/.claude/session-data/`, chosen by working directory and often another worktree's, plus the project-type line. A run with the variable set got an empty `additionalContext` where the run before it got 1,929 characters.
- `ECC_DISABLED_HOOKS=session:start` would switch off the whole hook, pruning included. The variable above is narrower.

The two headless runs cost $0.008 and $0.005.

## Left for later

- The Vercel plugin's SessionStart hook injects about 14,700 characters ("Vercel Knowledge Updates") at startup and again after each compaction. It isn't ECC, so it was left alone.
- The ecc skill list can only shrink by installing ECC's skills selectively instead of as a plugin, which changes how ECC is updated. Not proposed.

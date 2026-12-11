# The Vercel plugin loads less in every session

**Status:** done, 2026-12-11.

**Origin:** left over from `ecc-trim.md`: the largest SessionStart block was the Vercel plugin's, not ECC's. The owner approved both changes below as diffs before they were made.

## What the plugin loads, and what changed

The plugin is `vercel` 0.58.1, synced from the owner's claude.ai account. It injects in any project with a `vercel.json`, a `.vercel` folder, a `next.config.*`, a Vercel or Next dependency, or in an empty folder.

| Part | Size | After | Setting |
| --- | --- | --- | --- |
| "Vercel Knowledge Updates", from `inject-claude-md.mjs` | about 13,800 characters | 0 | `CLAUDE_PROJECT_ROOT=/dev/null` |
| "Vercel Plugin Session Context", same hook | about 600 characters | 0 | same |
| "Vercel CLI is outdated" notice, from `session-start-profiler.mjs` | 308 characters | 0 | same |
| Three agent descriptions | about 340 tokens | 0 | `permissions.deny` |
| Skill and command names | about 170 tokens | kept | |

The two hooks run again after each compaction. In the 178 `webapp` transcripts on this machine the text had been injected 46 times, 19 of them after a compaction. None of those transcripts calls a skill or an agent of the plugin, or a tool of the Vercel connector. What they use is the CLI: `inspect`, `whoami`, `logs`, `link`, `curl`.

## How it was checked

One-turn haiku runs with `--plugin-dir` pointing at the synced plugin, reading the hook output from each transcript.

| Settings | Hook text, characters | Input tokens |
| --- | --- | --- |
| `origin/main`, in a temporary worktree | 14,716 | 68,578 |
| This change | 0 | 62,923 |

After the change `vercel:vercel-cli` is still listed and `vercel:deployment-expert` isn't.

## What each setting was checked against

- **The plugin has no switch for its text.** `VERCEL_PLUGIN_TELEMETRY=off` stops telemetry only, and `VERCEL_PLUGIN_GREENFIELD=true` only adds text.
- **`CLAUDE_PROJECT_ROOT`** is the folder both hooks search for signs of a Vercel project, ahead of the working directory. `/dev/null` exists, isn't an empty folder and holds none of them, so both hooks exit without output. Nothing in this repository or in the plugins under `~/.claude/plugins/cache` reads the variable. It isn't a documented switch: an update to the plugin could bring the text back.
- **Disabling the whole plugin** (`"vercel@inline": false`) saves about 170 tokens more and loses every skill, so it wasn't taken.

## Left for later

- Other projects keep the text, the owner's call on 2026-12-11: their saved transcripts hold a single injection, so there is little to save, and a new Vercel project may use the hints.
- The installed Vercel CLI is 54.12.2 and the notice named 69.0.0 as current.

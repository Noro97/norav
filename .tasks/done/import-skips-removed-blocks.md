# The import writes only registered block types

**Status:** done, 2026-12-03. Nothing ran on production.

**Origin:** the Tech debt register item "`npm --prefix cms run import` stops on `tech_marquee`", handed over by the session that hid the `user:add` password. Worked through ECC: `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, then `/ecc:learn-eval`.

## What was wrong

`cms/scripts/import-content.mts` still built and placed `tech_marquee`, `bento_grid` and `projects_intro`, which #128 removed from `BLOCK_REGISTRY` after 0034 soft-deleted their rows. It threw `No registry entry for "tech_marquee"` after writing `about`, `impact_strip`, `capabilities` and `experience`, so `db:reset` left a fresh embedded database with the seed and four blocks. Every other type it writes is still registered.

## What changed

- **`cms/src/lib/import-content.ts`**, new. It holds the script's pure half, moved over: the constants, `unflatten`, `buildBlocks`, `buildEntries` and `BLOCK_ORDER`, plus a new `prepareImport(read, order?)`.
  - `prepareImport` builds both languages and validates every block against the registry, English and then Russian merged over it, and every experience entry the same way.
  - It returns `{ blocks, entries, problems }`.
  - It reads no files: the caller passes a `NamespaceReader`.
- **`cms/scripts/import-content.mts`** keeps the file reader, the database checks and the writes. If `problems` isn't empty, it exits with "Refused to import, and wrote nothing".
- **The three types are gone** from `BLOCK_ORDER` and `buildBlocks`. So are `TECH`, `BENTO_METRICS`, `BENTO_TILE_SLOTS` and `PROJECTS_INTRO`, and `legacy-i18n/{en,ru}/{bento,skills}.json`, which nothing else read.
- **`cms/src/lib/__tests__/import-content.test.ts`**, new, with 6 tests:
  - every placed type is registered;
  - nothing is built that isn't placed;
  - the frozen namespaces produce no problems;
  - blocks come in order, with their positions;
  - the hero is placement only, and every other block has both languages;
  - a removed type is refused, with nothing prepared.
- **`src/content/__tests__/banned-claims.test.ts`** also scans `cms/src/lib/import-content.ts`, since the import's copy moved there. Without this, the copy would have left the scan.

## Decided without asking (D22)

- **Refuse, don't skip.** An unknown type is a problem that stops the import before its first write. Skipping it with a warning would let `db:reset` report success with a section missing. The test fails before that anyway.
- **Move the build, not just the list.** A test of the type list alone would miss a schema change to `about`. Checking the built content catches both, and `tsc` now checks code it never saw before.
- **Check before writing.** The old script validated block by block, between writes, so one bad block left a half-imported database.
- **Entries follow the blocks' rules.** They are now stored as the schema parsed them, and the Russian entry is checked merged over the English one. Both passed on the frozen namespaces.
- **Positions follow the shorter list.** On a rerun, blocks after `experience` move up by 3000. Their order doesn't change.
- **Left alone.** `cms/scripts/link-block-images.mts` still has a `bento_grid` pass, which has found nothing since 0034. The import still puts every block on the home page, the layout from before 0012. Both are in the Tech debt register.

## TDD evidence

| Stage | Commit | Evidence |
| --- | --- | --- |
| Reproduced | none | On a throwaway embedded database, `seed` passed, and `import` threw `No registry entry for "tech_marquee"` after four blocks |
| RED | `faa49e7` | The test, with the script's code moved into `src/lib` unchanged: 3 of 6 failed, naming `tech_marquee`, `bento_grid` and `projects_intro`. Those were the only three problems, so every other block and entry already validated |
| GREEN | `ded9e7c` | 6 of 6. `npm --prefix cms run typecheck` passed, and its `noUnusedLocals` confirmed nothing dead was left |

## Review

`/ecc:code-review` found nothing above LOW. Its one LOW: `buildBlocks` runs past 50 lines. It moved unchanged, and splitting it would have hidden the move in the diff. No `.tsx`, auth, CMS API or migration changed, so neither `/ecc:react-review` nor `ecc:security-reviewer` applied.

## What `/ecc:learn-eval` kept

- **`CLAUDE.md`:** a CMS script's logic lives in `cms/src/lib`. Promoted on its second time in `RETRO.md`.
- **`RETRO.md`:** the lesson, pointing at the rule.
- **`RETRO.md` Tool notes:** the port-3300 guard, `--tsconfig` for scripts that import through `@/`, and `release --dry-run` as a check of every block.
- **No skill:** three commands fit in a tool note. Nothing about the owner was new for the auto-memory.

## How it was verified

- **On a throwaway embedded database,** run from a scratch `X/cms` with `X/db` linked to this worktree's `db/`. `cms/.pglite` and `cms/.env` were untouched.
  - `seed`: exit 0, 43 migrations applied.
  - `import`: exit 0. 12 blocks, the hero as placement only, and 6 experience entries.
  - `import` again: exit 0, every row "(updated)".
  - `release --dry-run`: exit 0. `buildPublication` validates every block of every page in every locale, and it found no problem.
  - Another worktree's CMS held port 3300, so the scripts' guard refused. A scratch preload made the guard's probe see nothing there. That CMS uses its own `.pglite`.
- **CMS on Node 20.20.2:** `typecheck`, `test` (19 files, 145 tests) and `build`.
- **Site on Node 20.20.2:** `npx tsc --noEmit`, `npm run lint`, `npm test` (63 files, 450 tests, run again after the scan change), `npm run build`, `npm run size:check` and `npm run prerender:check` (26 routes, 0 problems).
- **Production:** `curl https://cms.norav.dev/api/health` returned ok, version 35, 43 migrations. Nothing here runs in the site or the CMS app.

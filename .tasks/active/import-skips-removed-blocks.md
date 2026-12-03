# The import writes only registered block types

**Status:** in progress, 2026-12-03
**Origin:** Tech debt register in `STATE.md`: `npm --prefix cms run import` stops on `tech_marquee`, so `db:reset` leaves a fresh embedded database with the seed and none of the content.
**Branch:** `claude/import-skips-removed-blocks`

## What's wrong

`cms/scripts/import-content.mts` still builds and places three types that #128 removed from `BLOCK_REGISTRY`: `tech_marquee`, `bento_grid` and `projects_intro`. Migration 0034 soft-deleted their rows. Every other type the script writes is still registered.

Reproduced on a throwaway embedded database: `seed` completes, then `import` writes `about`, `impact_strip`, `capabilities` and `experience`, and stops with `No registry entry for "tech_marquee"`.

## What's being done

- The three types leave the import.
- A CMS test checks the import against the registry.

## How it'll be verified

- `seed` then `import` on a throwaway embedded database, run from a scratch `X/cms` with `X/db` linked to the repo's `db/`, complete, and the imported blocks validate.
- `npm --prefix cms run typecheck`, `test` and `build`, and the site's checks.

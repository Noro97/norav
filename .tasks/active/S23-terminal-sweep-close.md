# S23: Terminal, sweep and close

**Status:** in progress, 2026-12-13.
**Origin:** `docs/plan/prompts/S23-terminal-sweep-close.md`, started by S22's session (D24).
**Branch:** `claude/happy-cerf-a6ee4c`, from `main` at 6e0783d (PR #191 merged).
**Production at the start:** 48 migrations, version 40, published 2026-12-12 11:07 UTC.

## What's being done

1. Terminal: a 200 ms power-on, none under reduced motion; a `pipeline` command that prints S15's publish pipeline in ASCII from the diagram's own spec and labels, in English and Russian.
2. Removal, step one: migration 0049 soft-deletes every row of `capabilities`, `proof_detail`, `kit_process`, `kit_cta_banner`, `kit_compare_table` and `kit_tool_stack`, with its test block; published through the runbook.
3. Removal, step two, in a second PR once that version is live: the six types leave the registry, `blocks.tsx`, their components and any style only they used.
4. Sweep: `review-animations` on every animated thing on the site, at 1440, 375 and 320 px, reduced motion on and off, English and Russian; `motion:check` with `--hold-ms 3000 --hold Widget-` for the demos.
5. Closing numbers beside S13's baseline: Lighthouse on every route in `lighthouserc.json`, live LCP, entry and lazy chunk sizes.
6. `/ecc:harness-audit`, and every auto-memory entry checked against the code.
7. S22's after-merge live numbers recorded in `STATE.md`.

## How it's verified

- `terminal-strings.test.ts` and `terminal-commands.test.ts` cover the pipeline in both languages; the power-on is checked in Chrome at 1440 and 375 px with reduced motion on and off.
- `db/tests/schema.test.mjs` covers 0049; the rehearsal's and production's dry runs show only those rows.
- The Definition of done in `docs/plan/README.md`.

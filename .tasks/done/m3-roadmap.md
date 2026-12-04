# Milestone 3 roadmap

**Status:** done, 2026-12-04. Docs only; nothing ran on production, and version 36 is unchanged.
**Origin:** the owner asked for one document covering what's done, what remains, what to change across the project, recommendations and where to start, with the site to become "the best, full of interactive and creative components, animation, illustrations and assets". Planned through ECC: three Explore agents, `ecc:planner`, and three grilling rounds with the owner, who then approved the plan.
**Branch:** `claude/m3-roadmap`, one PR.

## What

- `docs/plan/README.md`:
  - D4, D5 and D11 rewritten, and D12 extended, each with "owner, 2026-12-04, G7" and the old wording;
  - D24 covers S13–S23;
  - the Goal names Milestone 3, and "Where this comes from" lists `milestone-3.md`;
  - the non-goals add a 3D library on the hiring path and AI video;
  - a Milestone 3 table, its rules, and three Definition-of-done additions.
- `docs/plan/milestone-3.md`: the milestone's design. Where the project stands, principles, one idea per section, the WebGL decision, ranked improvements, the order and why, risks, the owner's track, and how the milestone is checked.
- `docs/plan/prompts/S13-guardrails.md` to `S23-terminal-sweep-close.md`: one prompt per session, in S11's format. Each ends by starting the next (D24), and S23 starts none.
- `docs/plan/asset-prompts.md`: the plate is optional, a section on what's drawn in code and where 3D may come from, and the "what's needed" table brought up to date.
- `.tasks/STATE.md`: the current focus is Milestone 3, with S13 next. Adds "Decided 2026-12-04: Milestone 3", three owner items, and "→ S1x" pointers in the Tech debt register.
- A Russian version for the owner, as a Claude Doc. It stays untracked, because everything tracked is in English.

## Decided without asking (D22)

- **The order:** guardrails first (S13), because every later session needs them to prove it broke nothing, then the motion system (S14), then visuals from the most explanatory (case-study diagrams) to the least (terminal).
- **No new runtime dependency.** The site's own WebGL2 helper instead of three.js, which costs about 130–170 KB for no idea that needs it.
- **Diagram labels live in the diagram's chunk, not the snapshot,** because Russian content is at 22.7 of 25 KB gzip.
- **The entry budget is lowered after S13 wins room,** to the new measure plus 1.5 KB, so new visuals go to lazy chunks.
- **The experience axis starts at Aug 2018,** the first role in `facts.md` and the published timeline. The planner's draft said 2020.
- **`useHoverClip` is a new hook.** The planner said it came from the Lab cards, but neither repo has one.

## How it was verified

- Every existing path the documents name was checked with `ls` and `grep`: 26 paths, all present, including the four unused CSS animations in `src/index.css` and the 15 files in `public/assets/illustrations/`. Paths a session will create are marked as such.
- Facts the ideas use were read from `facts.md` and `src/content/snapshot.en.json` (version 36): 90 seconds and HTTP 546, pgmq and polling for Proof App; 70 REST operations and 25 Socket.IO events for Nova Prism; the checksum swap for norav.dev; Yerevan (UTC+4); roles from Aug 2018; each role's `stack`; the impact strip's `source` lines.
- The i18n numbers were measured: `projects.json` gzips to 2,041 bytes and `terminal.json` to 994.
- The skills the prompts name are in `.claude/skills/` (or are ECC's), and `review-animations` is read by path, as `SOURCES.md` says.
- The Russian doc has the same sessions, decisions and improvements as the English plan, and holds no "2020".
- CI on the PR's latest commit.

## What `/ecc:learn-eval` kept

- **`CLAUDE.md`:** the facts rule now says a compacted summary, an agent's report or a plan isn't a source. Promoted on its second time in `RETRO.md`.
- **`RETRO.md`:** that lesson, with the two cases.
- **Auto-memory:** the owner wants a plan in English in the repo plus a Russian Claude Doc, added to `owner-writes-russian.md`.
- **No skill:** nothing here is a procedure worth repeating.

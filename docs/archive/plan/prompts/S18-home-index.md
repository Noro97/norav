# S18: The work index comes alive

You're giving each row of the work index a picture of what it leads to: a schematic for a case study, a real clip for a demo. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and `.tasks/done/S17-lab-specimen.md`
- `docs/plan/README.md`: D4, D12, the Milestone 3 rules and the Definition of done
- `docs/plan/milestone-3.md`: the Work index row
- `src/components/sections/WorkIndex.tsx`, `src/diagrams/`, `src/components/ui/VideoPlayer.tsx`, `src/motion/`

## 2. Where we are

- `/` and `/work` list the three case studies and four demos as a ruled index with no pictures.
- S15 and S16 drew each case study's system with the diagram kit.
- A spec names no main run. The first run that is neither refused nor down is `publish` (norav), `after` (Proof) and `register` (Nova Prism). Proof's narrow drawing runs to 13 rows, and its wide one to 3 columns by 5 rows, so a schematic is likely to come from the wide layout.
- The demos are live widgets on `/demos/*`. D12 puts real recordings in its first tier.
- `LabCard`, in `src/components/sections/LabTeaser.tsx`, already loads its clip only on the first mouse hover or keyboard focus, and never under reduced motion or for a touch. Its tests are in `LabTeaser.test.tsx`. `useHoverClip` can start from it, and the Lab cards can then use the hook.
- On `/` the work index sits below the first screen, and the first screen is all `motion:check` reads. S17 checked its piece below the fold in the browser instead: "WebGL" in `docs/DESIGN_SYSTEM.md` says how.

## 3. Goal and principles

- A case-study row carries a small schematic of its diagram, no labels, and a packet runs through it on hover or focus.
- A demo row plays 4–6 seconds of a real recording of that demo, at its real speed, on hover or focus.
- Without hover, on touch or under reduced motion, rows show a still: the schematic, or the clip's first frame.

## 4. Reference

- **ECC:** `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`.
- **Skills:** `emil-design-eng` (hover frequency, durations), `animation-performance`, `accessibility` (focus, `aria-hidden` on decoration), `break-ui`, `review-animations`, and the `motion-check` procedure. A worktree has no `.claude/skills/`, which is gitignored, so read a skill there from the main checkout's copy.
- Recording: headless Chrome as in `RETRO.md`'s tool notes, then `ffmpeg`, which is installed.

## 5. Rules

"Session rules" and "Milestone 3 rules" in `docs/plan/README.md` apply. No new dependency. Nothing runs on production. The rows gain no words.

## 6. Tasks in order

1. **Schematics.** A compact rendering of each case study's diagram, from the same data, no labels, `aria-hidden`, in the prerendered row. The packet runs once per hover or focus, under a fine pointer for hover. Tests for the rendering and the trigger.
2. **Recordings.** For each demo, record 4–6 seconds of the live widget doing its main thing at 1x, from `/demos/*` on the built site. Encode WebM and MP4 at the row's display size, each 400 KB or less, with a WebP poster of the first frame. Commit the recording script, so a demo that changes can be recorded again.
3. **`useHoverClip`**, tests first: loads the clip only on the first hover or focus, plays it muted and inline, pauses and rewinds on leave, and does nothing under reduced motion, Save-Data or a coarse pointer.
4. **Check** with the `motion-check` procedure at 1440, 375 and 320 px, reduced motion on and off, English and Russian, with the clips and the chunk held back. No clip is requested until a hover or focus. Lighthouse on `/` matches the baseline.
5. Open the PR and merge it.

## 7. At the end

- Move the task file to `.tasks/done/`. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S19, edit `prompts/S19-evidence-and-time.md` in this PR.
- After the merge, run `npm run measure:live` and record it.
- Start S19 as D24 says, with the line `Read docs/plan/prompts/S19-evidence-and-time.md and follow it.`

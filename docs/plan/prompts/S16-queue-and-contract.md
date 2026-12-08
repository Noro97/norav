# S16: The queue and the contract

You're drawing the other two case studies with S15's kit: Proof App's queue and Nova Prism's contract. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and `.tasks/done/S15-diagram-kit.md`
- `docs/plan/README.md`: D3, D12, D15, D23, the Milestone 3 rules and the Definition of done
- `docs/plan/milestone-3.md`: the Proof App and Nova Prism rows
- `docs/plan/runbook-publish.md`, `docs/plan/facts.md`
- The published `/work/proof` and `/work/nova-prism` in both snapshots
- `src/diagrams/` and the pipeline diagram S15 built, and "Diagrams" in `docs/DESIGN_SYSTEM.md`: a new diagram is a spec, its words, a line in `registry.ts` and an id in the schema's `diagrams.ts`

## 2. Where we are

- Proof App has no footage: the owner dropped the recording, and `proof-shot-list.md` stays for later. Its story is text under the widget.
- Its published copy describes the change: at first the request waited for Gemini, up to 90 seconds, and Supabase cut it off with HTTP 546. Now the phone inserts a pending row, a trigger puts a job on a pgmq queue, a worker calls Gemini, and the verdict comes back over Realtime, with polling if that drops.
- Nova Prism's copy: one file describes all 70 REST operations, one typed file describes all 25 Socket.IO events, and the API registers its routes from them.
- S15 left the kit, the `diagram` and `diagramCaption` fields, and migration 0045's pattern.

## 3. Goal and principles

- Proof App's diagram shows what footage would have: why the queue exists, before and after.
- Nova Prism's shows the contract as the centre the code hangs from.
- Same rules as S15: complete without motion, words from published copy, new words reviewed once.

## 4. Reference

- **ECC:** `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`, and `ecc:security-reviewer` for the migration.
- **Skills:** `emil-design-eng`, `animation-performance`, `accessibility`, `break-ui`, `review-animations`, and the `motion-check` procedure.

## 5. Rules

"Session rules" and "Milestone 3 rules" in `docs/plan/README.md` apply. Publishing is gates G2 and G3. Proof App and Nova Prism stay private repositories (D18): draw only what their published pages say, nothing read from their code.

## 6. Tasks in order

1. **Proof App, the queue.** Before: one request waiting up to 90 seconds, cut off with HTTP 546. After: pending row, trigger, pgmq job, worker, Gemini, the verdict over Realtime, polling as the fallback. A toggle switches before and after; "Drop Realtime" shows polling taking over. Gentle: the two states side by side, steps by button.
2. **Nova Prism, the contract.** The contract at the centre, 70 operations and 25 events, the API's routes registered from it. "Add a route outside the contract" is refused at the contract. Gentle: step buttons.
3. Extend the kit only where these need it, with tests. Keep the diagrams chunk inside its budget, or raise it in the PR with the reason.
4. **Check** with the `motion-check` procedure at 1440, 768, 375 and 320 px, reduced motion on and off, in English and Russian, with the chunk held back. Both pages' prerendered HTML holds the full static diagram.
5. **Migration 0046** sets each study's `diagram` and `diagramCaption` in `en` and `ru`, only where each is unset, with its test block. It goes in the code PR, because `migrate` runs from `main` (S15).
6. **Open the code PR** without the `merge-when-green` label. It renders correctly with the content published now. **Report to me and wait** for the copy review of the captions, button labels and what each run says, on the finished pages in both languages (G3). Merge after my yes, with the copy as approved.
7. **Publish** through the runbook, then the snapshot PR.

## 7. At the end

- Move the task file to `.tasks/done/`, with the approved copy. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S17, edit `prompts/S17-lab-specimen.md` in the code PR.
- After the snapshot PR merges, run `npm run measure:live` and record it.
- Start S17 as D24 says, with the line `Read docs/plan/prompts/S17-lab-specimen.md and follow it.`

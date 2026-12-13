# S17: The Lab specimen

You're adding the site's one WebGL piece: a specimen drawn in code on the Lab teaser, below the fold, behind a poster. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md`, `.tasks/RETRO.md`, and `.tasks/done/S16-queue-and-contract.md`
- `docs/plan/README.md`: D7, D11, D12, the Milestone 3 rules and the Definition of done
- `docs/plan/milestone-3.md`: "Heavy things wait", "WebGL and dependencies" and the Lab teaser row
- `docs/plan/asset-prompts.md`, section 3: the plate's subject, the five vessels
- `src/components/sections/LabTeaser.tsx`, `src/motion/`, the Motion section of `docs/DESIGN_SYSTEM.md`

## 2. Where we are

- The Lab teaser on `/` has no plate: the owner never generated one, and its `plate` and `plateCaption` fields are empty. If the owner has published a plate by now, it becomes this piece's poster.
- D11 allows WebGL on the hiring path only after first paint, on visibility, behind a static poster, off under reduced motion, Save-Data and on low-end devices, one context per page.
- S14 left `canRunHeavy()` and `Enhance`. S13 left a gl budget of 8 KB gzip.
- No 3D library is allowed, and the Lab's `.glb` scans aren't used (D12).

## 3. Goal and principles

- The specimen from the plate prompt, built in code: five clear-glass vessels of different heights, joined in sequence by one copper wire, the last vessel empty. Raymarched from signed distance fields, in the palette, lit in rust where the pointer is.
- If the specimen can't hold its frame rate, a contour field takes its place: the same palette, the same pointer, far cheaper.
- A visitor who never gets WebGL sees a finished poster and misses nothing.

## 4. Reference

- **ECC:** `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`.
- **Skills:** `animation-performance` and `core-web-vitals` first; `emil-design-eng` for the pointer response; `review-animations` on the result; the `motion-check` procedure.
- Measure on a real GPU and with the CPU throttled 4x and 6x, as `RETRO.md`'s tool notes describe. A pass there is a floor for a mid-range phone, not proof of one.

## 5. Rules

"Session rules" and "Milestone 3 rules" in `docs/plan/README.md` apply. No new dependency. Nothing runs on production. The piece has no words, so there's no copy review: if you find you need a caption, it waits for a session that has one.

## 6. Tasks in order

1. **`src/gl/`**, tests first, with a fake WebGL2 context: create a context, compile one fragment shader over a full-screen triangle, set palette and pointer uniforms, cap the device pixel ratio at 1.5, pause and resume, and recover from a lost context by showing the poster. About 2–4 KB gzip.
2. **`acquireGL()`**: one context per page. A second request gets nothing, and its caller shows its poster. Tested.
3. **The poster**: an SVG of the specimen, drawn in code, in the prerendered HTML in a reserved box. The owner's plate replaces it if one is published.
4. **The specimen.** Through `Enhance` and `canRunHeavy()`, after `load` and on visibility. In the first second, measure frame times; if it can't hold the frame budget at 375 px with DPR 1.5, switch to the contour field. Pause off screen and in a hidden tab. Reduced motion, Save-Data and a low-end device keep the poster.
5. **Check.** Lighthouse on `/` and `/ru/` matches S13's baseline, and no canvas, shader or gl chunk is requested before `load`. The gl chunk is inside its budget. At 1440, 375 and 320 px the poster and the canvas share one box with no shift, with the chunk held back. The console is empty on `site-built`, including after a forced context loss.
6. Open the PR and merge it.

## 7. At the end

- Move the task file to `.tasks/done/`, with the frame times you measured. Update `STATE.md` and `RETRO.md`.
- Run `/ecc:learn-eval` and send each result to its home.
- If what you found changes S18, edit `prompts/S18-home-index.md` in this PR.
- After the merge, run `npm run measure:live` and record it.
- Start S18 as D24 says, with the line `Read docs/plan/prompts/S18-home-index.md and follow it.`

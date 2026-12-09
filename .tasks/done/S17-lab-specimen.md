# S17: The Lab specimen

**Status:** done, 2026-12-09. Nothing ran on production; the site's version 38 is unchanged. Code in PR #179, and the live check in the PR after it.
**Origin:** `docs/plan/prompts/S17-lab-specimen.md`. `start_session` isn't available in the VS Code extension, so the owner asked S16's conversation to run it, in its own worktree.
**Branch:** `claude/s17-lab-specimen`, from `main` at ebd9962 (PR #178).
**Production at the start:** 46 migrations, version 38, published 2026-12-08 18:12 UTC (`api/health`). The Lab teaser has no plate: `plate` and `plateCaption` are empty.

## What was done

1. `src/gl/`, tests first against a fake WebGL2 context (`__tests__/fake-gl.ts`):
   - `acquire.ts`: `acquireGL()` hands out the page's one context. A second caller gets `null` and keeps its poster, and a released lease frees it.
   - `stage.ts`: `createStage()` compiles one fragment shader over a full-screen triangle built from `gl_VertexID`. It polls `KHR_parallel_shader_compile` where the browser has it, keeps the old program if a new one fails, caps the pixel ratio at 1.5 and the buffer at 600,000 pixels, and on `webglcontextlost` releases its lease and calls back once.
   - `frames.ts`: the frame meter. It skips 5 frames, takes 45, and holds when the median gap is within 20 ms and the 90th percentile within 34 ms. A pause drops a partial sample.
2. The poster, `lab-specimen/SpecimenPoster.tsx`: an SVG drawn from `lab-specimen/geometry.ts`, the geometry the shaders use. It is in the prerendered HTML of `/` and `/ru/`, in a box the stylesheet reserves.
3. The specimen, `src/gl/lab-specimen.ts` and `lab-shaders.ts`:
   - five clear-glass vessels of different heights, raymarched from signed distance fields;
   - one copper wire through the first four, resting on the fifth's rim, so the last is empty;
   - lit in rust under a fine pointer;
   - the contour field as its fallback.
   `LabSpecimen.tsx` loads it through `Enhance` with `when={canRunHeavy}`. The canvas reads where the poster sits and draws onto it.
4. `docs/DESIGN_SYSTEM.md` has a WebGL section under Motion.

## Measured

- **Frame times**, at 375 px with DPR 1.5, buffer 490×275, on this Mac's GPU in headless Chrome. Each figure is the median, 90th percentile and largest of 145 rAF gaps:

  | CPU | Median | p90 | Largest | Shows |
  | --- | --- | --- | --- | --- |
  | as is | 16.7 ms | 17.6 ms | 17.7 ms | specimen |
  | throttled 4x | 16.7 ms | 17.3 ms | 17.6 ms | specimen |
  | throttled 6x | 16.7 ms | 17.4 ms | 17.7 ms | specimen |

  The display's 60 Hz sets the floor. CPU throttling doesn't slow a shader, so these say nothing about a slow GPU.
- **The fallbacks:**
  - with the main thread kept busy for 30 ms a frame until the contour field showed: specimen, then the contour field, which held, with the canvas at 1% until it did;
  - busy throughout: specimen, contour field, poster, the canvas removed;
  - with the GPU loaded by a heavy shader in a visible canvas of its own, 1600×1000 at 50 ms a frame: specimen, contour field, poster. The canvas was never shown.
- **Reveal:** the specimen fades in 856 ms after its canvas is added (compile plus 50 frames), at 375 px.
- **Drawing on demand**, counted through `drawArrays` at 1440 px:
  - 51 frames to measure;
  - 0 in the next second;
  - 42 while a mouse moved for 15 frames and the light eased after it;
  - 34 while the light went out after the pointer left the window, then 0;
  - 0 off screen while the mouse moved.
- **No shift.** The chunk was held 2.1 s by Slow 3G after `load`, at 1440, 375 and 320 px. The box, the heading, the cards and the poster had the same rects while it came and after. The canvas filled the box exactly: 819×344, 327×184 and 272×153 CSS px. There were no `layout-shift` entries after the scroll, and no sideways scroll. At 320 px with DPR 2 the buffer is 408×229, the 1.5 cap.
- **Nothing before `load`.** On `/` and `/ru/`, the gl chunk is requested only after the box comes near, and the prerendered HTML has no canvas.
- **The poster stays:**
  - under reduced motion and Save-Data (`matchMedia` and `navigator.connection` replaced in an init script): no gl request and no canvas;
  - after a forced context loss (`WEBGL_lose_context`): `data-gl="poster"`, the canvas removed, the box's height unchanged.

  The console was empty in each case.
- **Sizes**, Vercel-like build:
  - gl chunk 5.1 KB of 8.0 KB gzip;
  - entry 103.3 KB of 104.6 KB gzip;
  - stylesheet 15.6 KB of 17.0 KB gzip;
  - the poster adds 2.5 KB to the prerendered `/`, 0.6 KB gzip on its own. With its inlined styles each home page grows by 2.8 KB raw, and nothing else differs from production's `/` but the hashed asset names.
- **Lighthouse** 13.6.0 through `@lhci/cli` 0.16.0, mobile preset, median of 5, Chrome 158, the Vercel-like build on `site-built` with `cms.norav.dev` blocked, as in STATE's "Baseline, 2026-12-08, home LCP":

  | Page | Perf | A11y | BP | SEO | LCP | CLS | Transfer |
  | --- | --- | --- | --- | --- | --- | --- | --- |
  | `/` | 100 | 100 | 100 | 100 | 0.78 s | 0.004 | 283 KB |
  | `/ru/` | 100 | 100 | 100 | 100 | 0.79 s | 0.000 | 316 KB |

  The baseline read 0.78 and 0.79 s, CLS 0.004 and 0.000, and 279 and 313 KB. Lighthouse never scrolls to the teaser, so no run requested the gl chunk.

## After the merge

- PR #179 merged as 237b09a on 2026-12-09 at 08:22 UTC, with every check green, and Vercel deployed it. `health` still read 46 migrations and version 38.
- On norav.dev, signed out, `/` and `/ru/` carry the poster in their HTML, and the live entry is the one built locally, `index-ELrOOHBL.js`.
- In Chrome:
  - at 1440 px on `/`, no gl request until the box was scrolled into view. Then `data-gl="specimen"`, the canvas at opacity 1 and 819×344;
  - at an emulated 375 px with DPR 2 on `/ru/`, the same, with the canvas 327×184 on a 490×275 buffer and no sideways scroll.

  The console was empty both times.
- `measure:live`, two reads: `/` 0.98 and 0.95 s, `/ru/` 0.95 and 0.96 s, all within 1.0 s. After S16 they read 0.98 and 0.94 s, and 1.02 and 1.01 s.

## Found and fixed while checking

- **The light lost the box after a scroll.** `onPointer` used the box's rect from the last layout, and a scroll doesn't wake a ResizeObserver. It now reads the rect at each event while playing, and ignores events while paused. A pause also puts the light out, so the piece comes back dark. Both have tests.
- **The wire showed corners and looked dim.** Each curve is now 10 straight pieces rather than 6. The copper is about 0.8 of its token at the tube's centre, as on the poster. Its edge is smoothed over one pixel.
- **The contour field showed its rectangle.** The lines fade to the buffer's edges.
- **The specimen could swap for the contour field in view** (`review-animations`, standard 10). It is now measured at 1% opacity, and the canvas fades in only over a drawing that holds. The first version measured at opacity 0. The code reviewer doubted it, and a test showed Chrome then skips the GPU's work: a heavy shader took 16.7 ms a frame at 0, and 50 ms at 1 and at 0.01.
- **A plate that fails to load left an empty box** (`/ecc:react-review`). `LabSpecimen` drops it and uncovers the drawn poster, whether it fails before or after the page mounts. There is a test.

## Review

- `/ecc:code-review` (the `ecc:code-reviewer` agent; a first run died on a network error and was run again): nothing CRITICAL or HIGH, approved. Its findings and what was done:
  - MEDIUM: after a rest the light leapt on in one frame, because the last frame's time was kept. It's cleared when the frames stop. Tested.
  - MEDIUM: a context lost a task before its event made `use()` throw, as an unhandled rejection. `use()` and `draw()` ask `isContextLost()` too. Tested, with the fake context now handing out no shader when lost, as a browser does.
  - MEDIUM: the light stayed on when the pointer left the window from near the box. `pointerout` with no `relatedTarget` puts it out. Tested.
  - LOW, fixed: the tilt was written into the shader to two decimals, so it drifted about 0.4 units off the rims. It now has six. The vessel count, spacing and the box rays test against come from the geometry. The ray box no longer divides by `D.x`, which is 0. The fade-out on a fallback could never run, and is gone. `begin()` does nothing after `stop()` or a fallback to the poster.
  - LOW, left: the buffer isn't resized when the pixel ratio changes without the box changing, as on a move to another monitor. The mapping stays right; only sharpness suffers.
  - Tests added for its gaps: the mapping onto a letterboxed poster at a pixel ratio of 2, a specimen that won't compile, and a stop while the contour field compiles. The fake `cancelAnimationFrame` now cancels one frame, not all.
- `/ecc:react-review`: nothing CRITICAL or HIGH. Two MEDIUM findings:
  - the failed plate, fixed;
  - the canvas over a published plate, which is as planned. "If the owner has published a plate by now, it becomes this piece's poster." The comment now says so.

  Of the LOW notes, the poster's `hidden` prop is now `covered`.
- `review-animations`, read from the main checkout's `.claude/skills/`, which worktrees don't have:
  - the reveal and fade-out animate opacity only, over the `base` and `quick` tokens with `arrive`;
  - the light eases toward the pointer from wherever it is, so it can be interrupted, and it needs `(hover: hover) and (pointer: fine)`;
  - reduced motion never loads the module.

  The one finding, the swap in view, is fixed above.
- `/ecc:learn-eval`:
  - three lessons went to `RETRO.md`, and the WebGL checking procedure to `docs/DESIGN_SYSTEM.md`;
  - "don't build while a check reads `dist`" repeats the 2026-11-05 note on edits during a browser check, so it became a rule under "Commands" in `CLAUDE.md`;
  - no skill, since the procedure lives in DESIGN_SYSTEM, and nothing for the auto-memory.

## Decided

- **The box sits above the heading below 1280 px and beside it from 1280 px.**
  - Below 1280 it is 16:9, then 21:9 from 768 px, at most 20rem tall.
  - From 1280 it is 64% of the heading's width, on the right.
  - On the live page, the heading's text reaches too far right below 1280 for the drawing to sit beside it.
- **A published plate is the poster.** It covers the drawn poster, which keeps its box for the canvas to measure, and the canvas fades in over it.
- **The frame rule:** 5 frames skipped, then 45. It holds at a median within 20 ms and a 90th percentile within 34 ms: a 50 fps median, and at most one frame in ten slower than 30 fps.
- **The light** follows only a fine pointer, eases with a 90 ms time constant, and reaches 48 px outside the box.
- **No caption:** the piece has no words, so there was no copy review.

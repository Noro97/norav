# Milestone 3: engineered and alive

**Planned:** 2026-12-04, after Milestone 2 and the December follow-ups.
**Sessions:** S13 to S23, one at a time, each starting the next (D24). The table is in "Sessions" in `README.md`, and each session has its prompt in `prompts/`.
**Decisions it rests on:** D4, D5, D11 and D12 in `README.md`, changed by the owner on 2026-12-04 under G7.

The owner asked for a site that is "the best, full of interactive and creative components, animation, illustrations and assets". This milestone takes that literally and keeps the site's job (the Goal in `README.md`): a hiring manager should leave knowing more about the work, not just having watched something move. Every idea below explains a system the case studies already describe, using only words that are already published.

## Where the project stands

The record is `.tasks/STATE.md` and the files in `.tasks/done/`. In short, on 2026-12-04:

- **Shipped.** Milestone 1 (S1–S8) on 2026-11-21, Milestone 2 (S9–S12) on 2026-11-28, and five follow-ups in December: a hidden password prompt in `user:add`, site paths in the admin, an import that refuses before writing, the footer's Lab link with a router that keeps to its own pages, and case-study figures that hold their file's frame.
- **Production.** Content version 36, 44 migrations, English and Russian.
- **Speed.** Live median LCP of `/`: 0.92 s, 0.95 s and 0.94 s in the last three measurements. `/work/norav` says it's under a second. Lighthouse CI checks `/` only and fails above 1.5 s.
- **Room.** Entry JS is 105.0–105.6 KB gzip of a 106 KB budget, CSS 15.0 of 17 KB, Russian content 22.7 of 25 KB. A local build on Node 26 reads 324.0 KB raw, over the 323 KB limit.

**Not finished:**

- The Lab teaser's plate was never generated. Its fields are empty.
- No testimonials, for lack of material (D19).
- Proof App has no footage. The owner dropped the recording, and `proof-shot-list.md` stays for later.
- Six registered block types sit on no page: `capabilities`, `proof_detail` and four kit sections. `testimonials` stays for D19.
- Nothing uses the 15 SVGs in `public/assets/illustrations/` or `scripts/generate-illustrations.mjs`. Nothing uses the CSS for `marquee`, `bento-glow`, `dash-flow` or `cursor-blink`.
- Confetti in `ProductDetailModal.tsx` ignores reduced motion.
- `/work/proof`'s LCP was 2.14 s at the S8 baseline, because the widget replaces its placeholder.
- `@view-transition { navigation: auto }` in `index.css` covers only full page loads, so SPA navigation never animates.
- The release still reports `rebuild: not_configured`, so each publish from a session needs a snapshot PR.
- CI runs Node 20 for the site and CMS. Vercel deprecated it on 2026-10-01, and the Lab already runs 26.

## Principles

### Static first, alive after

- Every visual is in the prerendered HTML in its final, readable state: a diagram's nodes, labels and arrows, a chart's widths, a cover's shapes. Motion is added after hydration and never hides anything first.
- The hero's text and the H1 never move, because one of them is the LCP element. The impact numbers are final from the first frame, with no counting up.
- A visual without its motion is still complete. A reader with JavaScript off, reduced motion on, or a slow phone misses nothing they need.

### Heavy things wait

- `Enhance` (S14, `src/motion/`) wraps any visual that has motion. It renders the static form, then loads the motion code as its own chunk after `load`, on idle and once the visual is near the viewport. Off screen, or in a hidden tab, the motion pauses.
- `canRunHeavy()` (S14) says no under reduced motion, Save-Data, a slow connection, `deviceMemory` or `hardwareConcurrency` below 4, or no WebGL2.
- `acquireGL()` (S17) hands out at most one WebGL context per page. A second request gets the poster.

### How it moves

- **Motion tokens** join `packages/design-tokens` in S14, in DTCG form: durations of 100, 150, 300 and 500 ms; the easing `arrive`, which is the `cubic-bezier(0.22, 1, 0.36, 1)` the code repeats by hand today, and `linear` for constant motion; the reveal's 8 px rise, 60 ms step and four steps at most.
- **Reduced motion means fewer and gentler changes, not none.** The global clamp in `index.css` stays as the safety net for CSS transitions and animations. A motion module under `Enhance` is started with `mode: 'gentle'` and gives its own gentle form in Web Animations, which the clamp doesn't reach: opacity or colour over at most 150 ms, step buttons in place of playback, feedback on press. Each such module has a test that starts it gentle and checks that nothing moves.
- **Scroll-linked motion** uses `ViewTimeline` and the Web Animations API from a lazy chunk, with styles set inline, because global CSS is at 15.0 of 17 KB. A browser without it shows the final state. Scroll only ever moves decoration, never whether text can be read.
- Hover effects apply only under `(hover: hover) and (pointer: fine)`. Keyboard shortcuts never animate, and a button pressed from the keyboard does exactly what a click does.

### What it's made of

- **The diagram kit** (S15, `src/diagrams/`): `Node`, `Edge`, `Packet` and `Diagram`, coloured from tokens. A horizontal layout from 768 px and a vertical one below. Each diagram is a `figure` with a `figcaption` and a visually hidden ordered list of its steps, so a screen reader gets the same story. Its EN and RU labels live in the diagram's own chunk, not in the snapshot, because Russian content is at 22.7 of 25 KB.
- **WebGL** is the site's own WebGL2 helper (S17, `src/gl/`, about 2–4 KB gzip): a context, one shader, a full-screen triangle, palette and pointer uniforms, device pixel ratio capped at 1.5, pause, and context-loss recovery.
- **Recordings** are real captures of the live demos (D12, tier 1), made by the session with Playwright and ffmpeg, 400 KB or less each.
- **Generated images** stay atmosphere only (D12). The owner generates them from a session's prompts. **3D** is built in code, or comes from a CC0 model with its source and licence recorded beside the file.

### The quality bar

A session that builds motion reads `emil-design-eng` and `animation-performance` first, and checks the result with `review-animations` (read it by path, since it doesn't start by itself). `accessibility`, `core-web-vitals` and `break-ui` cover the rest. Each visual is checked at 1440, 375 and 320 px, with reduced motion on and off, in English and Russian, with its chunk held back to prove the layout doesn't shift while it loads.

## One idea per section

Every label in this table comes from published copy or `facts.md`. Where a session needs a word that isn't published, it goes through that session's one copy review (G3).

| Section | The idea | Built with | Reduced motion | At 375 px | Session |
| --- | --- | --- | --- | --- | --- |
| Hero | "Systems under the interface": an isometric stack of four planes beside everything under the H1, from 1024 px, so the thesis keeps its width and wrapping. A request packet travels down through them and back once; on hover the layers part. It has no words, so it claims nothing | Inline SVG in the prerender, WAAPI after `load` | Static, layers parted | Hidden | S14 |
| norav.dev case study | The publish pipeline: Edit, Validate, Publication vN, Bake, Prerender, First paint, Idle checksum, Swap. Three buttons: "Publish" runs it, "CMS down" shows the page still drawing, "Invalid block" shows publish refusing | Diagram kit | Step buttons | Vertical | S15 |
| Proof App case study | The queue, before and after. Before: one request waiting up to 90 seconds for Gemini until Supabase cuts it off with HTTP 546. After: a pending row, a trigger, a pgmq job, a worker, Gemini, the verdict over Realtime, polling if that drops. It shows what footage can't | Diagram kit | Step buttons | Vertical | S16 |
| Nova Prism case study | Contract first: one file describes all 70 REST operations and one typed file all 25 Socket.IO events, and the API registers its routes from it. "Add a route outside the contract" is refused | Diagram kit | Step buttons | Vertical | S16 |
| Lab teaser | The site's first WebGL: a code-built specimen, five glass vessels joined by a copper wire, the subject of the plate prompt in `asset-prompts.md`, raymarched from signed distance fields. The pointer lights it in rust. If it can't hold its frame rate at 375 px with DPR 1.5, a contour field takes its place. The owner's plate, if it ever exists, becomes the poster | `Enhance`, `canRunHeavy`, `acquireGL`, SVG poster | Poster only | Cropped above the heading | S17 |
| Work index | A case-study row carries a mini schematic of its diagram, and a packet runs through it on hover or focus. A demo row plays 4–6 seconds of a real recording of that demo | A new `useHoverClip` hook | No clip, static schematic | Static | S18 |
| Impact strip | Each number links to the page that proves it, and a line draws from the number to its source | An `href` field and a data migration | The line appears without drawing | Same | S19 |
| Experience | The roles on one time axis, from the first role in `facts.md` (Aug 2018) to "Present". The current role ends in a rust live mark. Roles that overlap get their own lane | YYYY-MM dates in data, widths in the prerender | Static | Vertical | S19 |
| About, stack | Choosing a tool highlights the roles that used it (`?tool=` in the address), evidence instead of skill bars | State and opacity | Same, no transition | Same | S19 |
| Contact | "Your time and mine": the time in Yerevan (UTC+4, from `facts.md`) and how far ahead of the reader it is, the minute in rust | A client island in a reserved box, `Intl` | Same | Same | S20 |
| Navigation | Real SPA transitions: a row's title becomes the case study's H1, with the next page's chunk prefetched | `startViewTransition` | A 150 ms crossfade | Same | S20 |
| 404 | A map of the published pages, drawn from the snapshot, with the requested path drawn as a dead end. Every node is a link | Lazy SVG in `404.html` | Static | A list | S20 |
| Writing | A post's cover drawn from the post itself: one band per section, its length the section's word count, seeded by the slug. The same SVG feeds the share card | Built at build time | Static | Same | S21 |
| Demo pages | A blueprint of the widget instead of a spinner, and widgets below the first screen mount on visibility. This also fixes `/work/proof`'s LCP | SVG and CSS | Static | Same | S22 |
| Terminal | A 200 ms power-on, and a `pipeline` command that prints S15's steps in ASCII | Its lazy chunk | No power-on | Same | S23 |

## WebGL and dependencies

**Decision:** the site's own WebGL2 helper, no new runtime dependency.

- three.js would cost about 130–170 KB, and no idea in this milestone needs a scene graph or glTF. A raymarched SDF scene, a contour field and a full-screen shader are each one fragment shader.
- framer-motion stays only in the widgets that already use it. New motion uses CSS, WAAPI and `ViewTimeline`.
- The fallback chain is poster, then contour field, then the specimen, chosen by `canRunHeavy()` and a frame-time check in the first second. A context loss puts the poster back.
- The Lab's 14 `.glb` scans aren't used (D12): nothing records where they came from.

## Improvements, ranked by value for effort

| # | What | Why | Session |
| --- | --- | --- | --- |
| 1 | Node 26 in CI and Vercel, through `engines` and `.nvmrc` (24 as the fallback) | CI runs a version Vercel no longer deploys | S13 |
| 2 | A live LCP check and Lighthouse on `/`, `/ru/`, `/work/norav` and `/about`. The LCP threshold for `/` comes from CI's own median, aiming at 1.2 s | Nothing turns red between 1.0 and 1.5 s, where the public "under a second" breaks | S13 |
| 3 | Room in the entry chunk: the `projects` and `terminal` namespaces (about 2.0 and 1.0 KB gzip on their own) move out, an import guard keeps them out, and each lazy chunk gets a budget | Every later session adds code, and the entry has under 1 KB left | S13 |
| 4 | The deploy hook `release` reads | It removes the snapshot PR after every publish | Owner, G2 |
| 5 | A `release` warning when English copy changed and Russian didn't | Russian follows English by hand and drifts silently | S21 |
| 6 | `/work/proof`'s LCP | 2.14 s at the last baseline | S22 |
| 7 | A dead-class test for every class, not only colour utilities | A class nothing defines compiles to nothing, unnoticed | S14 |
| 8 | One share-card renderer, satori for `og.png` too | Two renderers draw one look | S21 |
| 9 | Remove the six unused block types, in two steps | Registered code nothing places | S23 |

**Later:** Next 16 and `@vercel/blob` 2.4, which clear the CMS's `npm audit` reports; a Content Security Policy; one snapshot chunk per page, once Russian content has under 1.5 KB of room.

**Not in this plan:** three.js on the hiring path, AI video, the Lab's scans, analytics, and a screen for collection revisions until someone asks for one.

## Why this order

- **S13 first,** because every later session needs its guardrails to prove it broke nothing: room in the entry chunk, budgets for lazy chunks, a live LCP check, and the Node version Vercel deploys. It changes nothing a visitor sees, and needs nothing from the owner.
- **S14 next,** because every visual after it uses its tokens, `Enhance` and `canRunHeavy()`. The hero drawing is its proof.
- **S15 and S16** build the diagram kit on the three case studies, where explaining the work matters most. Each publishes and has one copy review.
- **S17** adds the one WebGL piece, below the fold, once the gates exist.
- **S18** reuses the diagrams as schematics on the work index.
- **S19 and S20** touch the content model and the router, so they come after the visuals settle.
- **S21 and S22** close debts the new work makes cheaper: covers, one renderer, the Russian warning, the demo pages.
- **S23** sweeps everything, removes what's unused, measures and closes the milestone.

## Risks

| Risk | What keeps it small |
| --- | --- |
| The entry chunk fills before the work is done | S13 wins room first, and the import guard stops a lazy module creeping back. A raised budget is recorded in the PR with its reason |
| Hydration work pushes LCP over a second | Motion code loads after `load` and on idle. `measure:live` runs after every deploy that can move `/` |
| WebGL stutters on a mid-range phone | `canRunHeavy()`, the frame-time check, DPR 1.5 and the poster |
| Russian labels overflow | Each visual is checked at 320 and 375 px in Russian |
| New words creep in | Labels come only from copy or `facts.md`, and three sessions (S15, S16, S20) have a review |
| A browser lacks view transitions or `ViewTimeline` | Both are progressive: without them the site behaves as today |
| Removing a block type breaks publish | Two steps: soft-delete and publish, then remove the code (`CLAUDE.md`) |
| A recording looks like something it isn't | Only real captures of the live demos, at their real speed |
| Usage limits stop a session midway | Sessions are short, the task file says where each stopped, and D24's usage check runs before each start |

## The owner's track

None of this blocks a session.

- **Optional:** the Lab plate, from `asset-prompts.md`, section 3. If it exists by S17, it becomes the specimen's poster.
- Two real testimonials (D19).
- Delete the content dumps on the Desktop, listed in `STATE.md`.
- Set the deploy hook `release` reads, so publishes rebuild the site (G2).
- Only if Vercel ignores `engines`: set Node 26 in the Vercel projects (G6).

## How the milestone is checked

- S13 records a baseline: Lighthouse on the four routes, live LCP, entry and lazy chunk sizes. S23 records the same at the end.
- Every session meets the Definition of done in `README.md`, including the motion checks it adds.
- S23 runs `review-animations` across the site at 1440, 375 and 320 px with reduced motion on and off, and `/ecc:harness-audit` for the milestone.

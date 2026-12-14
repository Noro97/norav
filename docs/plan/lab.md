# The Lab

How `norav.dev/lab` is built, the plan agreed with the owner on 2026-12-14, how an exhibit is added or updated, which checks to run, and the audit of the same day.

## How it is built

- **Its own repo and deployment (D7, D18).** The Lab is `Noro97/creative-lab`, a private pnpm and turbo monorepo. It deploys to `creative-lab-rho.vercel.app`, and Vite builds it with `base: "/lab/"` into `dist/lab`. This repo's `vercel.json` rewrites `/lab` and `/lab/(.*)` to that deployment. `src/content/__tests__/prerender.test.ts` asserts that these are the only rewrites. The site loads none of the Lab's code.
- **Routing.** One page with hash routes (`/lab/#thermal`). The index is `/lab/`.
- **What is public (D8).** Eleven exhibits are listed in `packages/catalog/src/public-exhibits.json` in the Lab repo: thermal, camera, web3, tactile-glitch, avatar, globe, axiom, legal, qr-tree, 2048 and bomber. D8 said ten; the plan of 2026-12-14 adds each project as it passes its brief, and the Lab's checks now allow up to 15. `pnpm build:lab` builds only these. `pnpm check:lab` fails if anything of the other 20 reaches the build. The creative-lab README records why each of the others stays hidden: Russian text, assets with no recorded source, hotlinked photos or made-up testimonials.
- **English only (D8, D13).** `/ru/lab` redirects to `/lab/` in `vercel.json`, because no Russian Lab exists.
- **Links from the site.** The site's footer places the `lab_teaser` block (`src/components/sections/LabTeaser.tsx`): a drawn poster, a line and "Open the Lab". Its exhibits come from the CMS `lab` collection: nine exhibits with approved one-line descriptions, posters under `/assets/lab/` and three clips. Web3 and QR Tree have no row. The Russian snapshot links to `/lab/` too.
- **Design.** The Lab copies the site rather than importing it, because the two deploy separately.
  - `packages/tokens/tokens.json` in the Lab holds this repo's values from `packages/design-tokens/tokens.json` and `docs/DESIGN_SYSTEM.md`. That covers the comp B colours, the three faces, the heading scale and the radii, with nothing that glows.
  - The header and logo copy `Navigation.tsx` and `packages/content-schema/src/brand.ts`.
  - The favicon is a copy of `public/norav-logo.svg`.
  - When the site changes any of these, the Lab is updated by hand. Its README, section "Дизайн", lists where each one lives.

## The plan, 2026-12-14

The owner's aim: every project in the Lab is finished and shows something real, not a pet project left halfway. Agreed in a grilling session on 2026-12-14. The briefs, the status of each project and the inventory live in the Lab repo (`docs/exhibits/<id>.md`, README "Статус проектов", `docs/inventory.md`).

**For whom.** People hiring or commissioning frontend and creative work.

**Three groups.** The index lists them in this order, under these names:

- **Projects:** each one solves a problem a visitor can name and lets them test the solution in 10 seconds.
- **WebGL:** graphics as a craft.
- **Games.**

| Group | Exhibits |
| --- | --- |
| Projects | legal (streamed AI output of unknown length without a jumping layout), axiom (live telemetry on the GPU where DOM dashboards choke), thermal (which cooling measure helps which streets, before the money is spent), camera (depth of field from the real optics), globe (where a global network's bottleneck is), avatar (a voice assistant's state without words), QR Tree (a branded QR code that still scans, exported as SVG or PNG), Hands-free (control without touching, with a webcam only, all on the device), Aero (how shape changes lift and drag, a 2D teaching model), MODULOR (a print poster from a modular alphabet) |
| WebGL | Tactile Type (tactile-glitch, web3 and tactile-material as one exhibit with switchable finishes), Shader Carousel (gallery and fashion as one), Black Hole, Organic Portrait. Later: echoes, CELLFORGE, vehicle-showroom, neon-masks |
| Games | Arcade (the prizma games, 2048, bomber and hyper-conduit in one lobby with a daily seed), Yerevan Hood, Cyber City |

Everything else stays in the Lab repo as development-only, not deleted. The README there says why for each: a fictional brand page, a copy of someone else's game, a server needed, or private work.

**Done means.**

- **The problem and its test:** a named problem, a live solution, a 10-second test, and numbers measured in the exhibit itself. A tool only where it is cheap and honest.
- **Honest data:** simulated data is labelled on screen. No made-up metrics, clients, results or "live" badges.
- **What the visitor sees:**
  - one shared "How it works" panel in the shell, closed by default;
  - a card that starts with the problem, each new line approved by the owner (G3);
  - a poster and an explanation when WebGL is missing;
  - posters for desktop and phone.
- **Budget,** Lighthouse mobile on the public build: LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms.
- **Assets:** no CDN at run time, and a known origin for every asset.

**Workflow, per project.**

1. Brief in `docs/exhibits/<id>.md`.
2. The owner's yes.
3. Build.
4. Audit at 375–1600 px.
5. The owner's yes on the copy.
6. Merge.
7. Check on norav.dev.

At most three sessions run at once. Skills by stage:

| Stage | Skill |
| --- | --- |
| Brief | `product-management:write-spec`, then `grilling` with the owner |
| Copy | `design:ux-copy` |
| Panel and look | `impeccable` |
| Logic | `ecc:tdd-workflow` |
| Audit | `accessibility`, `core-web-vitals`, `web-quality-audit` |
| Before the PR | `ecc:code-review`, `ecc:react-review`, and `ecc:security-reviewer` when the exhibit uses the camera, microphone or uploads |

**Order.**

1. Pilots: legal and QR Tree. Both merged on 2026-12-14 with the owner's yes on their copy: legal in creative-lab #9, QR Tree in #10. Legal is live. Vercel refused #10's deploy because the account had reached its deployment limit, so QR Tree reaches `norav.dev/lab` with the Lab's next deploy.
2. The other Projects.
3. The WebGL merges.
4. Games.

The site's own work pages get the same treatment in a separate stage: each case study gets desktop and phone screenshots and a link, and Yerkir Real Estate gets a case study.

## Adding or updating an exhibit

All of this happens in the creative-lab repo. Its README, "Контракт экспоната", has the exhibit contract.

1. **Build or change the exhibit** in `packages/exhibit-<id>`, using only the kit (`@lab/ui`) and token roles. ESLint and stylelint reject raw colours and off-scale text.
2. **Clear it for publication.** Check four things:
   - English text.
   - A recorded source for every asset (D12).
   - Smooth at 375 px.
   - An empty console.
3. **Publish it in the catalog.**
   - Add the id to `public-exhibits.json`.
   - Set `needsWebGL`, `quiet` or `fullscreen` in its catalog entry. Use `fullscreen` when the exhibit has its own header. Set `backButton` if "←" covers its controls.
   - Use the CMS `lab` collection's line as the card description when there is one. A new line needs the owner's yes (G3).
4. **Record the poster.**
   - Run `pnpm build:lab`, then `pnpm --dir apps/portfolio exec vite preview --port 4180`, then `pnpm posters --only <id>`.
   - For a full-screen exhibit, add its id to `FULLSCREEN` in `scripts/poster-shots.mjs` first.
   - Set `poster: "<id>.webp"` in the catalog.
5. **Check it.**
   - `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm build:lab && pnpm check:lab`.
   - Look at the index and the exhibit in the preview at 1440 and 375 px, with an empty console.
6. **Open a PR in creative-lab.** That repo has no `merge-when-green`: merging deploys `creative-lab-rho`, so merge when the change is ready to be live. A session's branch (`claude/…`) gets no Vercel preview: the look is the local one above.
7. **Check it live.** After the deploy, look at `norav.dev/lab/` on desktop and phone. The local preview has no rewrite, so this is the only place the path, favicon and OG card are tested.
8. **The site's teaser lists exhibits from the CMS.** To feature a new exhibit there, add a row to the `lab` collection with its line and poster (the CMS track owns `cms/`).

The Vercel team is on Hobby. A day with many deployments can hit the daily limit, and then a merge deploys only after the reset.

## Audit, 2026-12-14

Live `norav.dev/lab` and every public exhibit, checked at 1440 and 375 px with the console open. Fixes are in creative-lab PR [#4](https://github.com/Noro97/creative-lab/pull/4), merged on 2026-12-14. The owner approved "How it's built" as the principles' heading on 2026-12-14, in place of "System Architecture Highlights".

| Found | Status |
| --- | --- |
| The shell had its own design: Inter, a lime accent, a custom cursor, a marquee, and its own top bar | Fixed: the site's tokens, faces, header and footer |
| A fixed status bar showed "ENGINE READY", a hard-coded "WEBGL 2.0" and an FPS that read 0–1 in a background tab | Removed |
| The index's H1 stayed hidden until an anime.js animation ran, against static-first | Fixed: the heading is static |
| The filter offered two empty groups, "Landing & Brand Sites" and "Components & Case Studies" | Fixed: only groups with public exhibits |
| Cards had no images | Fixed: posters recorded from the public build |
| `/favicon.svg` was requested from the site's root and returned 404 | Fixed: `/lab/favicon.svg`, the site's logo |
| The OG card showed the old look | Redrawn in the site's style, same text |
| The index loaded 13 font files and a 190 KB motion chunk: React was bundled with framer-motion and anime.js | Fixed: React in its own chunk, entry 252 KB → 67 KB raw, three variable faces |
| Exhibits sized themselves for the old 64 px bar and 32 px status bar | Fixed: `--lab-header-h` and `--lab-stage-h` |
| Legal drew its own fixed header over the shell's | Fixed: legal is full screen |
| Thermal's loading screen covered the navigation | Fixed: it starts below the header |
| The globe used raw purple and cyan; on phones its clock and "Return to orbit" button sat off-screen | Fixed: repainted, and its HUD wraps |
| Console: `THREE.Clock` deprecated (globe), `PCFSoftShadowMap` removed (2048, bomber) | Fixed |
| Console: `THREE.Clock` inside @react-three/fiber 9.8 (thermal) | Open: inside the library, whose latest stable release is 9.8.2 |
| Console: PixiJS BindGroup warnings on leaving avatar, globe and tactile-glitch (not legal or axiom, as first noted) | Fixed: they close with `{ removeView: true }`, which keeps Pixi's shared texture pool that its filter system still binds |
| On phones legal's status line was clipped, and its header pushed "on-device" and "Tokens" off-screen up to 1023 px | Fixed: the header and status line drop parts by width |
| On phones axiom's sliders and buttons ran off the right edge, and its subtitle pushed the title out of the header | Fixed: the sliders share the row, the buttons wrap, the subtitle starts at `sm` |
| After a resize axiom's deck stopped updating: every upload of the larger Pixi canvas failed (`GL_INVALID_VALUE`) | Fixed: the texture is reallocated when the canvas size changes |
| `/ru/lab` returned 404 | Fixed here: redirect to `/lab/` |
| Unused shell components (`Topbar`, `StatusBar`, `KineticTitle`, `HUDOverlay`) and Inter | Deleted |

**Decisions**

- **The Lab copies the site's tokens rather than sharing a package.** It lives in a separate private repo with its own deploy (D7, D18), so a shared package would mean publishing one.
- **The header's links are absolute URLs to norav.dev.** The Lab is another deployment, so relative links would stay inside it.
- **Card lines come from the CMS `lab` collection,** which the owner already approved. Web3 has no row there; the owner approved its line on 2026-12-14.
- **Posters are the Lab's own** (`apps/portfolio/public/posters`), not the site's `/assets/lab/` images. Those sit on another origin and show the old palette.

The inventory of other projects on the Mac lives in the private Lab repo (`docs/inventory.md`), because it names private and client work.

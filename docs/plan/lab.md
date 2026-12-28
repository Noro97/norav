# The Lab

How `norav.dev/lab` is built, the contract by which the site's pages embed the Lab's exhibits (2026-12-15), the plan agreed with the owner on 2026-12-14, how an exhibit is added or updated, which checks to run, and the audit of 2026-12-14.

## How it is built

- **The site draws the Lab's pages (G7, owner, 2026-12-15).** `/lab` and `/lab/<id>` are pages of this site, in the CMS page tree, under the site's own `Navigation` and footer. Each exhibit runs inside its page, in a frame, from the Lab's deployment in embed mode. Until then the Lab served its own pages behind a rewrite, with copies of the site's header and footer, and the copies drifted: A6 changed the menu and the Lab's did not follow. The contract between the two is "The embed contract" below.
- **Its own repo and deployment (D7, D18).** The Lab is `Noro97/creative-lab`, a private pnpm and turbo monorepo. It deploys to `creative-lab-rho.vercel.app`, and Vite builds it with `base: "/lab/"` into `dist/lab`. This repo's `vercel.json` rewrites only the paths the frame needs to that deployment (below). The site loads none of the Lab's code: the frame does, on an exhibit's page only.
- **Routing.** In the Lab, one page with hash routes (`#thermal`). On the site, `/lab` is the index and `/lab/<id>` an exhibit, where `<id>` is the Lab's catalog id. The old addresses `/lab/#<id>` reach the index, which sends them on to `/lab/<id>`.
- **What is public (D8).** Fourteen exhibits are listed in `packages/catalog/src/public-exhibits.json` in the Lab repo: thermal, camera, legal, qr-tree, modulor, aero, showroom, chronos, aether, voice-booth, arcade, combs, hyper-conduit and magneto-puck. The site has a page and a `lab` row for each. D8 said ten; the plan of 2026-12-14 adds each project as it passes its brief, and the Lab's checks allow up to 19 (15, then 17, until 2026-12-20). MODULOR, aero and Hands-free joined on 2026-12-15 (creative-lab#20, #21, #22), and the site's pages for them on the same day (0068). Black Hole and Organic Pattern followed (creative-lab#26, #27; the site's pages in 0070, version 56), then Arcade and Cyber City on 2026-12-16 (creative-lab#30, #31; the site's pages in 0071, version 57). Vehicle Showroom, Voice Booth and CELLFORGE joined on 2026-12-20 (creative-lab#35, #36, #37; the site's pages in 0082, version 70), and so did Lost Edits and Slow Query (creative-lab#39, #40; the site's pages in 0085, version 73). The same day the owner removed six for good: Bottleneck Globe (globe), AXIOM//GRID (axiom), Voice State Cloud (avatar), Organic Pattern, Black Hole and Cyber City. Migration 0086 moved their rows and pages to the CMS Trash (version 74), `vercel.json` sends their addresses to `/lab/`, their posters are gone from `public/assets/lab`, and their packages from the Lab repo, so a restored version 73 or older would show them with no picture and no exhibit. Voice to Text joined on 2026-12-23 (creative-lab#44; the site's page in 0093, version 78), and Neon Masks and Hyper Conduit on 2026-12-24 (creative-lab#45, #46; the site's pages in 0094 and 0095, versions 79 and 80). Magneto Puck joined on 2026-12-25 (creative-lab#47; the site's page in 0096, version 81). The same day Heat Island Sandbox was rebuilt (creative-lab#48; its new line and poster in 0097, version 82), and so was Optic Lab (creative-lab#49; 0098, version 83). Adaptive AI Legal OS was rebuilt on 2026-12-26 as Sign Here (creative-lab#50; its new name, line and poster in 0099, version 84); its id and address are still `legal`. Lift & Drag Tunnel was rebuilt the same day as Stall (creative-lab#52; its new name, line and poster in 0100, version 85); its id and address are still `aero`. QR Tree was rebuilt the same day (creative-lab#54; its new line and poster in 0101, version 86), and so was Vehicle Showroom, as Take It Apart (creative-lab#56; its new name, line and poster in 0104, version 88); its id and address are still `showroom`. That evening the owner removed six more for good: Slow Query, Lost Edits, Hands-free, Neon Masks, CELLFORGE and Voice to Text. They left as the first six did, with 0102 and 0103 in version 87, so a restored version 86 or older would show them with no picture and no exhibit. Arcade got a room of three machines and a new Echo on 2026-12-27 (creative-lab#59; its new poster in 0105, version 89), and a new CryoGrid and a new Blast Haulers the same day (creative-lab#61, #63; 0106 and 0107, versions 90 and 91). Right Twice a Day, whose id is `chronos`, joined on 2026-12-28 (creative-lab#65; the site's page in 0108, version 92), and so did There Is No Mosquito, whose id is `aether` (creative-lab#68; 0109, version 93) and Combs Before Winter, whose id is `combs` (creative-lab#72; 0110, version 94). Arcade holds Blast Haulers, Echo and CryoGrid and replaced 2048 and bomber: 0071 moved their rows and pages to the CMS Trash, and from version 57 `vercel.json` sends `/lab/2048` and `/lab/bomber` to `/lab/arcade`. On 2026-12-15 the owner took tactile-glitch and web3 off the list: they stay in the Lab repo as development-only exhibits, migration 0069 moved their rows and tactile-glitch's page to the CMS Trash, and `vercel.json` sends `/lab/tactile-glitch` to `/lab/`. `pnpm build:lab` builds only the public ones. `pnpm check:lab` fails if anything of the others reaches the build. The creative-lab README records why each of the others stays hidden: Russian text, assets with no recorded source, hotlinked photos, made-up testimonials, or no goal that can be justified.
- **English only (D8, D13).** `/ru/lab` and `/ru/lab/(.*)` redirect to `/lab/` in `vercel.json`, because no Russian Lab exists. The prerender and the sitemap leave out any address `vercel.json` redirects, and since 2026-12-15 so does the CMS's publication: a translation's snapshot carries no page whose address in it `vercel.json` redirects (`cms/src/lib/served-pages.ts`), so the Russian one has none of the Lab's pages, which freed about 2.3 KB of its gzip budget. It keeps the `lab` rows, which the footer's Lab teaser reads, and English keeps every page. The rest of the CMS follows the same rule (`isServedIn`): the Translations screen, the publish dialog's warnings and the drift check list nothing of those pages for Russian, copying a version back leaves their Russian translations as the drafts have them, and a Russian preview of one opens its English address. A Lab page names no Russian alternate, and its language switch leads to `/ru`.
- **Links from the site.** The site's footer places the `lab_teaser` block (`src/components/sections/LabTeaser.tsx`) on every page: a line and "Open the Lab", which leads to `/lab/`. The Lab's index carries the Creative Lab logo beside its title from 1024 px, where a drop of liquid glass lands on it (owner, 2026-12-20; `src/components/sections/lab/logo/`, and "WebGL" in `docs/DESIGN_SYSTEM.md`). It replaced the owner's drawing of a scientist at a console, which is in the history before that date. The footer's menu lists "Lab" at `/lab/`, the same address in every language. The home page shows every exhibit on a moving belt of cards, in place of the four demos the site had (owner, 2026-12-20; `lab_carousel`, 0088): a new exhibit's poster joins it by its `lab` row, and `SUBJECT` in `src/components/sections/lab/LabCarousel.tsx` says which side of the poster a tall card shows. The CMS `lab` collection holds a row per exhibit: its name, its approved card line, a poster under `/assets/lab/`, its group and its address, `/lab/<id>`.
- **Design.** The site's pages are the site's. Inside the frame the Lab still copies the site's tokens rather than importing them, because the two deploy separately.
  - `packages/tokens/tokens.json` in the Lab holds this repo's values from `packages/design-tokens/tokens.json` and `docs/DESIGN_SYSTEM.md`. That covers the comp B colours, the three faces, the heading scale and the radii, with nothing that glows.
  - The Lab's own header, footer and favicon copy `Navigation.tsx`, `packages/content-schema/src/brand.ts` and `public/norav-logo.svg`. Embed mode draws neither, and since 2026-12-15 they show only locally and on the Lab's previews: a top-level visit to `creative-lab-rho.vercel.app` goes to `https://norav.dev/lab/`, or to the exhibit's page there (`siteAddressFor` in the Lab's `apps/portfolio/src/app/embed.ts`, creative-lab#24). The frame (`/lab/embed?embed=1`), `/lab/assets/*`, `/lab/posters/*`, localhost and previews are never sent away.
  - When the site changes its tokens, the Lab is updated by hand. Its README, section "Дизайн", lists where each one lives.

## The embed contract

Agreed on 2026-12-15, when the owner chose to make the Lab real pages of the site (G7). Both repos follow it: this repo in `vercel.json`, `src/components/sections/lab/` and the `lab_index` and `lab_exhibit` blocks; the Lab in `apps/portfolio/src/app/embed.ts`.

**Who answers which address on norav.dev.** Vercel serves the site's files first and rewrites only what no file answers, and the site's prerender writes no file at the Lab's paths.

| Address | Answered by |
| --- | --- |
| `/lab`, `/lab/` | The site: the CMS page `lab`, whose `lab_index` section lists the `lab` collection by group |
| `/lab/<id>` | The site: the CMS page `lab/<id>`, whose `lab_exhibit` section names the exhibit by its id |
| `/lab/embed` | The Lab: a rewrite to `https://creative-lab-rho.vercel.app/lab/`, its one `index.html` |
| `/lab/assets/*` | The Lab: its scripts, styles, fonts and workers, under Vite's `base` |
| `/lab/posters/*` | The Lab: the posters its gates and index show |

`embed`, `assets` and `posters` are never an exhibit's id: the Lab's `check:lab` and this repo's `prerender.test.ts` both refuse them. Any other path under `/lab/` that no page answers is the site's 404.

**The frame's address.** `/lab/embed?embed=1#<id>`: the Lab's entry, a query flag, and the exhibit's hash route as the Lab has always read it. The path names the rewrite; the flag is what the Lab reads. Always relative, so the frame has the page's origin on norav.dev, on Vercel's previews and on `localhost`, where the site's dev and preview servers proxy the same three paths to the Lab (`LAB_ORIGIN` points them at a local Lab build instead).

**The frame.** `<iframe src="/lab/embed?embed=1#<id>" title="<the exhibit's name>" allow="fullscreen; autoplay; clipboard-write; microphone 'none'; camera 'none'">`, with no `sandbox`: the Lab is this site's own code, and same-origin scripts with `allow-same-origin` make a sandbox empty anyway. `fullscreen` is for an exhibit that asks for it itself. A frame from the page's own origin gets the microphone and the camera unless `allow` refuses them, so the microphone goes only to Voice Booth, which listens (`LISTENS` in `LabExhibit.tsx`), and every other frame says `microphone 'none'`. No exhibit uses the camera since Hands-free left on 2026-12-26, so every frame says `camera 'none'`. Until 2026-12-15 every frame got the microphone. The frame mounts after the page is drawn, so the prerendered page carries the exhibit's poster and not the Lab's scripts.

**How the Lab knows it is embedded.** All three must hold, read once as the app starts:

1. The query has `embed=1`.
2. It runs in a frame (`window.top !== window`).
3. The parent's origin, from `location.ancestorOrigins[0]` or else `document.referrer`, is the frame's own origin, `https://norav.dev`, or `http://localhost` or `http://127.0.0.1` on any port.

Then `<html data-embed>` is set, which makes `--lab-header-h` 0 and `--lab-stage-h` the frame's height. If the flag is there and any other check fails, the Lab draws itself as before, with its header, and sends nothing. If the flag is there in a top-level window at `/lab/embed`, someone opened the frame's address on its own: the Lab replaces it with `/lab/<id>`, the exhibit's page.

**What embed mode draws.** The exhibit and nothing of the shell's but its own controls:

- No header and no footer. A full-screen exhibit (`fullscreen` in the catalog) fills the frame as it filled the window; any other fills the frame's height.
- The "How it works" button and panel stay, where the catalog puts them.
- The round "←" stays on full-screen exhibits, where `backButton` puts it, and so do the gates' "Back to the lab" and the error screen's button. Each sends `back` instead of changing the hash.

**Messages.** The Lab posts to `window.parent`, addressed to the origin it checked, never to `*`. The parent reads a message only from its frame's `contentWindow`, from the frame's origin, with `channel: "norav-lab"`.

| Message | When | The page then |
| --- | --- | --- |
| `{ channel: "norav-lab", type: "ready", id, title }` | The exhibit, or the gate in its place, has drawn | Takes the poster off the stage |
| `{ channel: "norav-lab", type: "back" }` | A "back to the Lab" control was pressed | Goes to `/lab` |

There is no height message: the page gives the stage its height, and every exhibit fills it. The page sends the frame nothing.

**The page is the stage.** Since 2026-12-17 (owner) a card opens the exhibit straight into the window: the stage runs from under the site's header, which `LabExhibit` measures, to the bottom edge, with the exhibit's name only as a screen reader's heading. There is no title block, no line and no full-screen button; the header's Lab, or the exhibit's own back control, leads to the index. An exhibit may still ask for the browser's full screen itself (`allow` keeps `fullscreen`).

**"How it works" stays in the exhibit.** Its text sits in the Lab's catalog beside the exhibit it explains, is reviewed in the same PR as the code it describes, and is English like the exhibit. A copy in the CMS would drift from the code and wait on a Russian translation nobody can write before the exhibit is. The site's page carries the exhibit's name and card line from the `lab` collection, and its search title and description from page settings.

## The plan, 2026-12-14

The owner's aim: every project in the Lab is finished and shows something real, not a pet project left halfway. Agreed in a grilling session on 2026-12-14. The briefs, the status of each project and the inventory live in the Lab repo (`docs/exhibits/<id>.md`, README "Статус проектов", `docs/inventory.md`).

**For whom.** People hiring or commissioning frontend and creative work.

**What enters the Lab (owner, 2026-12-15).** Only work whose goal can be justified and that can grow until it solves a real problem. Graphics for their own sake don't enter. The briefs and the decisions behind them are in creative-lab#23.

**Two groups.** The index lists them in this order, under these names:

- **Projects:** each one solves a problem a visitor can name and lets them test the solution in 10 seconds.
- **Games.**

The WebGL group is gone (2026-12-15): Tactile Type and Shader Carousel don't enter the Lab.

| Group | Exhibits |
| --- | --- |
| Projects | Sign Here (`legal`: signing a lease while an AI still writes on it, on a page that moves the line away from the stamp and on one that holds it still), thermal (which side of a street ten trees cool more, on a city whose buildings cast shade, through a whole summer day), camera (how to keep two people sharp and the lights behind them big, on a portrait lens whose blur is computed), QR Tree (a QR code worth printing that still scans: a tree in one of four seasons, grown from a link, whose leaves line up into the code from straight above; the page reads every tree before it shows it), Stall (`aero`: why pulling harder doesn't save a plane whose wing has let go of the air, with lift and drag from a 1955 wind tunnel test), MODULOR (a print poster from a modular alphabet), Take It Apart (`showroom`: what holds a failed part, and the fewest parts to take off to reach it, on four home-made machines that come apart by hand), Right Twice a Day (`chronos`: whether one small lever cures a watch or only makes it look right, on four watches that run wrong for four reasons), There Is No Mosquito (`aether`: what a synthesizer's four main knobs do, by turning a pigeon into a mosquito for a radio play with no props), Voice Booth (a voice note cleaned of steady noise on the device, before and after at one loudness) |
| Games | Arcade (three daily games from one seed, the UTC date: Blast Haulers, Echo and CryoGrid as three machines in one room, whose tables show the day's levels, in place of 2048 and bomber), Combs Before Winter (`combs`: why a colony starves with honey still in the hive, on five hives where the comb built in summer is the road the bees walk in winter), Hyper Conduit (a flight through a giant synthesizer in which the ship only hits what is drawn: hits are read off a grid baked from the same Blender model), Magneto Puck (air hockey with magnets, on a table whose 1,760 needles show the force that moves the puck) |

Echoes is not proposed (2026-12-20): it has no problem a visitor would name. Yerevan Hood is the owner's own project, not an exhibit: it gets a work page instead. Everything else stays in the Lab repo as development-only, not deleted. The README there says why for each: a fictional brand page, a copy of someone else's game, a server needed, private work, or no goal that can be justified.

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

1. Pilots: legal and QR Tree. Both merged on 2026-12-14 with the owner's yes on their copy: legal in creative-lab #9, QR Tree in #10.
2. The other Projects: MODULOR, aero and Hands-free, live as version 53.
3. tactile-glitch and web3 leave the public list, and `/lab` loses its WebGL group (2026-12-15, version 55): 12 public.
4. Black Hole and Organic Pattern, live as version 56: 14 public.
5. Arcade, which replaces 2048 and bomber (`/lab/2048` and `/lab/bomber` redirect to `/lab/arcade`), and Cyber City, live as version 57: 14 public, under the limit of 15. The plan's list is done.
6. The third set (owner, 2026-12-20): Vehicle Showroom, CELLFORGE and Voice Booth, live as version 70: 17 public, the new limit.
7. Two about the back end (owner, 2026-12-20): Slow Query and Lost Edits, first in the Projects, live as version 73: 19 public, the new limit.
8. Six leave for good (owner, 2026-12-20): Bottleneck Globe, AXIOM//GRID, Voice State Cloud, Organic Pattern, Black Hole and Cyber City, off the site with version 74: 13 public.
9. Voice to Text (owner, 2026-12-23), the pair to Voice Booth, live as version 78: 14 public. Its speech model is about 54 MB, downloaded on a press, through this site's rewrite. Vercel's Hobby plan has 100 GB of traffic a month and can pause an account that goes over it, so its usage is worth a look in the first month.
10. Neon Masks (owner, 2026-12-24), rebuilt from an exhibit the Lab kept hidden, live as version 79: 15 public. Its 13 models are AI-generated, and the page says so. The owner cleared the terms of the web service that made them; the open Hunyuan3D-2.1 licence is narrower, so no model made with it joins them.
11. Hyper Conduit (owner, 2026-12-24), the second game, rebuilt from the owner's own prototype, live as version 80: 16 public. Its models and the grids for its hits come from one Blender script in the Lab repo.
12. Magneto Puck (owner, 2026-12-25), the third game, written anew from a mini-game in the Lab's PRIZMA, live as version 81: 17 public. The match of the day and the goal replay in its brief are not built.
13. Heat Island Sandbox, second version (owner, 2026-12-25), the first of the published exhibits to be improved in place, live as version 82: a city from Blender whose buildings cast shade, one task with ten trees, and a day to drag. The other exhibits follow one at a time, each with its own brief. A link to a layout, more streets with tasks and the wind's direction, in its brief, are not built.
14. Optic Lab, second version (owner, 2026-12-25), live as version 83: a portrait of two friends from Blender, blurred by the thin-lens formula while the visitor turns the focus and aperture rings. One task: both faces sharp, the lights still big. The bench with rays, presets and 46 controls is gone.
15. Six more leave for good (owner, 2026-12-26): Slow Query, Lost Edits, Hands-free, Neon Masks, CELLFORGE and Voice to Text, off the site with version 87: 11 public.
16. Four more improved in place on 2026-12-26, each from its own brief: Sign Here (version 84), Stall (85), QR Tree (86) and Take It Apart (88), four home-made machines from Blender that a visitor takes apart by hand. Sound and a second task for each machine, both in Take It Apart's brief, are not built.

The site's own work pages get the same treatment in a separate stage: each case study gets desktop and phone screenshots and a link, and Yerkir Real Estate gets a case study.

## Adding or updating an exhibit

The exhibit is built in the creative-lab repo, and its page is a page of this site. Creative-lab's README, "Контракт экспоната", has the exhibit contract, with "Режим встраивания" for the frame.

1. **Build or change the exhibit** in `packages/exhibit-<id>`, using only the kit (`@lab/ui`) and token roles. ESLint and stylelint reject raw colours and off-scale text. Its id is not `embed`, `assets` or `posters`: `check:lab` refuses those.
2. **Clear it for publication.** Check four things:
   - English text.
   - A recorded source for every asset (D12).
   - Smooth at 375 px, in the frame as well as on its own.
   - An empty console.
3. **Publish it in the catalog.**
   - Add the id to `public-exhibits.json`.
   - Set `needsWebGL`, `quiet` or `fullscreen` in its catalog entry. Use `fullscreen` when the exhibit has its own header. Set `backButton` if "←" covers its controls.
   - Use the CMS `lab` collection's line as the card description when there is one. A new line needs the owner's yes (G3).
4. **Record the poster.**
   - Run `pnpm build:lab`, then `pnpm --dir apps/portfolio exec vite preview --port 4180`, then `pnpm posters --only <id>`.
   - For a full-screen exhibit, add its id to `FULLSCREEN` in `scripts/poster-shots.mjs` first.
   - Set `poster: "<id>.webp"` in the catalog, and copy the poster to this site's `public/assets/lab/<id>-v<n>.webp` for its card. A new picture takes the next `n`, and the old file stays while a published version names it.
5. **Check it.**
   - `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm build:lab && pnpm check:lab`.
   - Look at the exhibit in this site's dev server at 1440 and 375 px, with an empty console: `LAB_ORIGIN=http://localhost:4180 npm run dev` sends the frame to the Lab's local preview.
6. **Open a PR in creative-lab.** That repo has no `merge-when-green`: merging deploys `creative-lab-rho`, so merge when the change is ready to be live. A session's branch (`claude/…`) gets no Vercel preview: the look is the local one above.
7. **Give it a card and a page in the CMS**, in a migration or by hand:
   - a row in the `lab` collection: its title, its line, its poster, its group, and the link `/lab/<id>`. The home page shows the line on the exhibit's card, so write it in Russian too, up to 200 characters, on the owner's yes;
   - a page `lab/<id>` with one Lab exhibit section whose exhibit is `<id>`, and a listing with its name and line.
   Publish once the Lab's deploy is live.
8. **Check it live.** Look at `norav.dev/lab` and `norav.dev/lab/<id>` on desktop and phone. `site-built` has none of the rewrites, so this is the only place the frame's path is tested.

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

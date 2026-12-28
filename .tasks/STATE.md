# Project state

The working model of this project. Read first every session, update every session. Check it against the code and production before trusting it.

## Stack

- **Site:** Vite 6, React 19, Tailwind 4, on Vercel. Every route is prerendered at build time. There is no animation library. `npm run chunks:check` keeps three.js off the first page, with the `projects` and `terminal` strings and the lazy halves of `src/motion/`, `src/diagrams/` and `src/gl/` (S13). GSAP went with the old `bento_grid`; the one S33 rebuilt has none.
- **Motion** since S14: tokens in `packages/design-tokens` (durations, easings, the reveal), `Enhance` and its schedule in `src/motion/`, and each module that moves something in `src/motion/lazy/`, a chunk of its own. "Motion" in `docs/DESIGN_SYSTEM.md` has the rules; `npm run motion:check` proves a visual costs nothing.
- **Node 26** since S13: `engines` in the site's, `cms/`'s and `db/`'s `package.json`, `.nvmrc`, and both CI jobs. Vercel follows `engines` over both projects' own setting, which says 24.x (the build logs warn so).
- **CMS:** Next.js 15 App Router, `pg`, TinyMCE, on Vercel at `cms.norav.dev`. Neon Postgres, Vercel Blob.
- **Shared:** `packages/content-schema` (Zod block registry), `packages/design-tokens`.
- **Pipeline:** CMS publish, immutable snapshot, baked by `prebuild` and split per page at build (`vite-content-plugin.ts`), prerendered by `scripts/prerender.mjs`, refreshed by checksum at idle.

## Commands

See `CLAUDE.md`.

## Definition of done

See "A session's checks" in `CLAUDE.md` and "Session rules" in `docs/plan/README.md`.

## Current focus

**Yerkir shows its live site, 2026-12-28** (`.tasks/done/yerkir-live-screens.md`): the case opens on the redesigned home page from yerkir-real.com, then the search and a property's page, each at desktop and phone width; the CRM's list stays. Its cards and its shared picture show the same home page. Migration 0112, published as version 96. Nothing is waiting for the owner.

**Fendr is the second case study, 2026-12-28** (`.tasks/done/work-fendr.md`): `/work/fendr`, right after Yerkir on Home and Work, with five desktop and five phone screens on made-up data that is blurred in the pictures. The client allows them, on the owner's word. The old Fendr counts are corrected on the site and in the CV. Migration 0111, published as version 95. The owner wants nothing more added to the Lab.

**Combs Before Winter joins the Lab, 2026-12-28** (`.tasks/done/lab-combs-before-winter.md`): the fourteenth exhibit and the fourth game, at `/lab/combs`. A visitor builds a comb in summer, one cell a week, and in winter the bees have to walk it to eat. Five hives, each with a way through, and an end. Migration 0110, published as version 94.

**There Is No Mosquito joins the Lab, 2026-12-28** (`.tasks/done/lab-there-is-no-mosquito.md`): the thirteenth exhibit, at `/lab/aether`. A radio play has lost its props, and a visitor makes four sounds with one knob each: a pigeon becomes a mosquito, a rubber cup a glass. Then the whole night plays by itself. Migration 0109, published as version 93.

**Right Twice a Day joins the Lab, 2026-12-28** (`.tasks/done/lab-right-twice-a-day.md`): the twelfth exhibit, at `/lab/chronos`. Four watches are wrong for four reasons, and one small lever can make them all look right but cures only one. A visitor moves it, lets a day pass and sees whom the watch let down. Migration 0108, published as version 92.

**Arcade has a new Blast Haulers, 2026-12-27** (`.tasks/done/lab-blast-haulers.md`): the last of Arcade's three stages. The date builds a yard, a blast shoves things into trucks, and a visitor loads them all with as few charges as they can. Migration 0107, published as version 91. Voice Booth and Modular Type Poster are the exhibits still in their first version.

**Arcade has a new CryoGrid, 2026-12-27** (`.tasks/done/lab-cryogrid.md`): the second of Arcade's three stages. The date builds a table of hot server racks, a visitor cools it with as few fans as they can, and a program sets the number to beat. Migration 0106, published as version 90.

**Arcade opens on a room, 2026-12-27** (`.tasks/done/lab-arcade-room.md`): the seventh published exhibit improved in place, the first of three stages. Three machines show the day's real levels on their tables, turning the date rebuilds them, and Echo is a new game played by sound. Migration 0105, published as version 89.

**Vehicle Showroom is Take It Apart, 2026-12-26** (`.tasks/done/lab-take-it-apart.md`): the sixth published exhibit improved in place, with a new name at its old address, `/lab/showroom`. Four home-made machines, Lantern, Stove, Postman and Gardener, have each lost one part. A visitor pulls parts off by hand to reach it, and a part that won't move shows what holds it. Migration 0104, published as version 88.

**Six more exhibits leave the Lab, 2026-12-26** (`.tasks/done/lab-six-more-leave.md`): Slow Query, Lost Edits, Hands-free, CELLFORGE, Neon Masks and Voice to Text, taken off the site, out of the CMS and its Trash, and out of creative-lab's code, at the owner's request. 11 exhibits stay. Migrations 0102 and 0103, published as version 87.

**QR Tree is four trees, 2026-12-26** (`.tasks/done/lab-qr-tree.md`): the fifth published exhibit improved in place, under its old name and address. A cherry, a willow, a maple or a pine grows from a visitor's link, and its leaves line up into the code from straight above. Migration 0101, published as version 86.

**Lift & Drag Tunnel is Stall, 2026-12-26** (`.tasks/done/lab-stall.md`): the fourth published exhibit improved in place, with a new name at its old address, `/lab/aero`. A visitor pulls a plane's nose up until the wing lets go of the air, then saves it by pushing the nose down. Migration 0100, published as version 85.

**Adaptive AI Legal OS is Sign Here, 2026-12-26** (`.tasks/done/lab-sign-here.md`): the third published exhibit improved in place, with a new name at its old address, `/lab/legal`. A visitor signs a lease while a robot prints notes on it, on a page that moves the line away from the stamp and on one that holds it still. Migration 0099, published as version 84.

**Optic Lab is a portrait, 2026-12-25** (`.tasks/done/lab-optic-lab.md`): the second published exhibit improved in place. Two friends from Blender, one of them blurred, and a lens whose rings are turned until both are sharp and the lights stay big. Migration 0098, published as version 83.

**Heat Island Sandbox is a city, 2026-12-25** (`.tasks/done/lab-heat-island.md`): the first published exhibit improved in place. Houses from Blender cast shade, ten trees go on one street, the sun is dragged through a day. Migration 0097, published as version 82. The other exhibits follow one at a time, each with its own brief.

**Magneto Puck joins the Lab, 2026-12-25** (`.tasks/done/lab-magneto-puck.md`): air hockey with magnets, on a table whose 1,760 needles show the force that moves the puck. 17 exhibits are public. Migration 0096, published as version 81.

**Hyper Conduit joins the Lab, 2026-12-24** (`.tasks/done/lab-hyper-conduit.md`): a flight through a giant synthesizer, the second of the Games, in which the ship only hits what is drawn. 16 exhibits are public. Migration 0095, published as version 80.

**Neon Masks joins the Lab, 2026-12-24** (`.tasks/done/lab-neon-masks.md`): a shelf of 13 heavy 3D models on a page that stays light, with what each way of loading them costs. 15 exhibits are public. Migration 0094, published as version 79.

**Voice to Text joins the Lab, 2026-12-23** (`.tasks/done/lab-voice-to-text.md`): a voice note becomes text on the visitor's device, and a line plays the recording from its place. 14 exhibits are public. Migration 0093, published as version 78.

**The audit's content findings are fixed in migration 0092, 2026-12-23** (`.tasks/done/content-facts.md`): Yerkir's extended contract, norav.dev's counts on the site and in the CV, `/about`'s search listing, the Russian About's name, role and stack, and the structured data's topics. Published as version 77.

**The audit's infrastructure findings are fixed, 2026-12-23** (`.tasks/done/infra.md`): old publications no longer open by counting, preview keys leave the logs and end with the session, `/api/chat` refuses other sites and spends nothing while `ask` is paused, sign-ins are capped per address, the SVG check closes the ways past it, every `.env*` stays out of git, and dependencies are up to date short of four major versions. Code only, nothing to publish.

**The rest of the audit's CMS findings are fixed, 2026-12-23** (`.tasks/done/cms-rest.md`): redirects for moved pages and posts, honest copies of an old version, a sign-in instead of lost words when the session ends, lists that say they didn't load, forms with only the fields the site draws, and `seed`/`import` kept off the live database. Code only, nothing to publish.

**`/work`'s radar fits the first screen, 2026-12-23** (`.tasks/done/work-radar.md`): from 1024 px it takes the height the screen leaves it, up to its old 38rem. Code only, nothing to publish.

**The site's own bugs from the audit are fixed, 2026-12-23** (`.tasks/done/site-bugs.md`): the phone's menu, scrolling behind an open picture, the Russian 404, addresses with a trailing slash, a missing build file cached for a year, `$` in the copy, the badge under Save-Data, an older manifest just after a publish, and the terminal's plurals. Code only, nothing to publish.

**Scheduled publishes go out on time, 2026-12-23** (`.tasks/done/schedule-on-time.md`): Vercel calls the cron route every 15 minutes (`schedules` in `cms/vercel.json`), with the GitHub workflow behind it, which alone ran about four times a day. A publish that is late says so in the CMS. Code only, nothing to publish.

**The CMS's serious bugs are fixed, 2026-12-23** (`.tasks/done/cms-serious-fixes.md`), from a full audit: the sign-in limit, Undo after a copy, text lost after a conflict, a restore forgotten after a page publish, a renamed page left at its old address, schedules and the Trash, and the picker behind the editor. Code only, nothing to publish.

**A case study's words and its devices share the first screen, 2026-12-21** (`.tasks/done/case-hero-side.md`): the title, the format, the description and the stack are one column, with the laptop and the phone beside it from 1024 px. Code only, nothing to publish.

**The language switch keeps the reader's place, 2026-12-20** (`.tasks/done/language-switch-place.md`): it still loads the other language's page whole, and now lands on the same part of the same section, with the page fetched ahead in Chrome. On 2026-12-21 the same PR made a page's head carry only the styles its markup uses, with the whole file loaded before the app starts: the pages had grown to their 900 ms on CI's slow machines, and now go over it in 0–2% of runs there. The place then holds while the app starts and the work cards take their height. Live after #335: `/` 0.99 s, `/ru/` 1.00 s. Code only, nothing to publish.

**Buttons are liquid metal and cards a little glass, 2026-12-20** (`.tasks/done/liquid-metal.md`): the owner's ask, after johuniq's button on 21st.dev. All of it is CSS in `src/index.css`, with the buttons in `src/components/ui/button.ts` and the rules in "Metal and glass" in `docs/DESIGN_SYSTEM.md`. The content is still version 76.

**The Lab took the place of the four demos, 2026-12-20** (`.tasks/done/home-lab-carousel.md`): the home page shows the Lab's 13 exhibits on a moving belt of tilted cards (`lab_carousel`), and NexusRoute, OmniGrid, FilterGraph and MerchForge are gone with their code, strings, pictures and libraries. Their addresses lead to `/lab/`. Released as version 75, with migration 0088; 0089 only tidies a fresh database. On the owner's word, 0090 deleted their four pages and the list on `/work` from the CMS Trash for good. Version 76, with 0091, gave all 13 cards their Russian lines. The old baselines below still name them.

**Six exhibits are gone from the Lab for good, 2026-12-20** (`.tasks/done/lab-six-leave.md`): Bottleneck Globe, AXIOM//GRID, Voice State Cloud, Organic Pattern, Black Hole and Cyber City, off the site and out of the Lab repo. 13 exhibits stay. Released as version 74, with migration 0086. Migration 0087 then deleted their pages and rows from the CMS Trash. Production is at 87 migrations.

**The Lab has two more Projects, about the back end, 2026-12-20** (`.tasks/done/lab-backend-pair.md`): Slow Query and Lost Edits, 19 exhibits in all. Released as version 73, with migration 0085. Production is at 85 migrations.

**About says its facts once, 2026-12-20** (`.tasks/done/about-facts-once.md`): no "At a glance" tiles, and the four facts under the bio say what only the tiles did. Released as version 72, with migration 0084. Production is at 84 migrations. No page places a `bento_grid` now.

**The "What I do" cards are shorter, 2026-12-20** (`.tasks/done/capability-cards.md`): no numbers and no outlined icons, and four pictures the owner generated. Code only, nothing to publish.

**Contact is simpler, 2026-12-20** (`.tasks/done/contact-simpler.md`): no clock and no "Email me" button, and the profiles are icons with no frame there and in the footer (PR #318, merged). The three tiles are gone from `/contact`: released as version 71, with migration 0083. Production is at 83 migrations.

**The Lab has three more Projects, 2026-12-20** (`.tasks/done/lab-three-exhibits.md`): Vehicle Showroom, CELLFORGE and Voice Booth, 17 exhibits in all. Released as version 70, with migration 0082. Production is at 82 migrations.

**Deleting an SVG no longer breaks a running dev server, 2026-12-20** (`.tasks/done/svg-not-a-source.md`): Tailwind doesn't read SVGs any more.

**The Lab has its logo, and liquid glass lands on it, 2026-12-20** (`.tasks/done/creative-lab-logo.md`): beside the title of `/lab`, in place of the drawing of the scientist.

**The CV names Yerevan Hood, and Proof App is off it, 2026-12-20** (`.tasks/done/cv-yerevan-hood.md`). The site's timeline and bio still have Proof App, and the profile's projects still list Nor Events: the owner hasn't decided on those.

**A section that throws disappears alone, 2026-12-19** (`.tasks/done/section-boundary.md`): the rest of the page stands.

**A tab older than the deploy no longer goes blank, 2026-12-19** (`.tasks/done/stale-tab.md`): a section whose code is gone reloads the page at its address, once.

**The home page has two quotes from people I've worked with, 2026-12-19** (`.tasks/done/testimonials.md`): under the jobs. Released as version 69, with migration 0081. Production is at 81 migrations. A third waits for its author's role and profile.

**Every job says its format, and no title says Senior, 2026-12-19** (`.tasks/done/timeline-formats.md`): the timeline, the headline, the project labels and the CV. Released as version 68, with migration 0080.

**The ribbon's star no longer holds up the first paint, 2026-12-19** (`.tasks/done/ribbon-star-font.md`): after the robot's deploy `measure:live` read `/` 0.98 s and `/ru/` 1.04 s. On one local server the ribbon's "✦" cost 20 ms, and naming its font took it back. Live, 20 ms is under the noise: after the deploy `measure:live` read `/` 0.97 s and `/ru/` 1.11 s, then 14 more runs of `/ru/` gave 0.97 to 1.21 s, median 1.02 s.

**The WebGL scenes move at 30 frames a second, 2026-12-19** (`.tasks/done/steady-thirty.md`): where the browser holds every page to 30, the hero, the radar and the Lab's specimen no longer freeze. Where the drawing itself is too slow, they still do.

**A robot stands in the hero, 2026-12-19** (`.tasks/done/hero-robot.md`): the owner wants no face in the banner, since it is on `/about`. Our own shader draws it in the squircles' canvas; it looks at the mouse. The owner said yes to the look.

**The project cards are a stack, 2026-12-19** (`.tasks/done/work-stack.md`): "Stacking Cards" from 21st.dev took the place of the picture-beside-words cards on the home page and `/work`.

**About's portrait is React Bits' Lanyard, 2026-12-19** (`.tasks/done/badge-portrait.md`): a badge on a strap in three.js, with the second photo on its back. It took the place of the reveal card.

**The tools ride a waving ribbon, 2026-12-19** (`.tasks/done/wave-ribbon.md`): one SVG ribbon under the home hero took the place of the two running rows.

**Glowing squircles stand behind the hero, 2026-12-19** (`.tasks/done/hero-squircles.md`): our own shader in the theme's corals took the place of the God Rays.

**Text breaks only where its room ends, 2026-12-19** (`.tasks/done/no-early-wraps.md`): headings and intros across the site lost their width limits, and the hero name is one line where it fits. The first screen holds the ribbon's two rows from 1024 px.

**`/work` opens with a radar, and its screenshots turn under the pointer, 2026-12-19** (`.tasks/done/work-radar.md`): React Bits' Radar took the place of the tilted Nova Prism screenshot, whose hover the project cards now have.

**The project page has a new layout, 2026-12-18** (`.tasks/done/case-study-layout.md`): mockup A, which the owner picked. The owner said yes to the built pages, and the merge deploys it.

**The site has no videos, and Work has no gallery, 2026-12-18** (`.tasks/done/no-videos.md`). Production is at version 67, with 79 migrations.

**About's portrait rains while it is held, 2026-12-18.** Press and hold, by mouse or finger, and digital rain falls behind him in the dark photo. The owner said yes to the look, and the merge deploys it. Details in `.tasks/done/about-portrait-rain.md`.

**The case studies show their screenshots on a laptop and a phone, 2026-12-18** (`.tasks/done/device-carousel.md`). The Yerkir case has the new CRM and the redesigned home page (`.tasks/done/yerkir-crm-and-redesign.md`): its old screenshots are gone.

**Milestone 5, the CMS, is done, 2026-12-18: A1 to A6 and B1 to B5.** B5 closed it: the admin opens on a dashboard.

What the CMS can now do:
- Dashboard (B5): what waits for a publish, what is live, the last ten changes, and nine content checks whose items open the field that fixes them, with the content budget over the last ten versions.
- Editing (A1 to A4): autosave with recovery, drag and drop, undo and a trash, ⌘K, the field kinds and the Composer, and the page drawn beside its form.
- Russian (A5): what is missing or behind English, edited side by side.
- Search and structure (A6): listings, canonicals, redirects, menus, templates.
- Library (B2): names, alt text, focal points, search, unused files, a 30-day trash.
- Publishing (B1, B3): one locked transaction, checks before it, version compare and restore, one page alone, a set time.
- Safety (B4): two-factor sign-in, sessions, write limits, the audit log.

B5 also fixed a bug that mattered: "publish this page" and the live status sorted versions as text, so with ten or more versions they took version 9 as the live one. Publishing one page would have put the rest of the site back to version 9. Production had never published one page alone, so nothing was lost.

The dashboard's first find: two sections still name `/work/proof`, which went to the trash on 2026-12-16. Tile 5 of the grid on `/about` links to it and answers 404; the site skips row 2 of the list on `/work`. The owner asked to remove both (2026-12-18): migration 0076 does, live in version 64 (2026-12-18). Production runs 76 migrations, and the committed snapshots are version 64. Details in `.tasks/done/CMS-B5-dashboard-health.md`.

**Milestone 4 is done, 2026-12-17: S24 to S33.**

What the milestone delivered:
- S24: comp B picked.
- S25: its tokens and faces.
- S26: the page grid and the footer with the Lab.
- S27: the hero with the portrait.
- S28: the case studies as large cards.
- S29: numbers, roles and contact.
- S30 and S31: the inner, case and demo pages.
- S33: the blocks rebuilt.
- S32: the sweep.

S32's close, in this PR:
- MerchForge's `−`/`+` read "Remove one"/"Add one" («Убрать один»/«Добавить один») to a screen reader, and FilterGraph's `<`/`>` read "Previous page"/"Next page" («Предыдущая страница»/«Следующая страница»). The owner approved the words (G3).
- The screenshot lightbox stands on solid black, since it lost its blur.
- The testimonial cards lost their gradient, blur and coral.

The checks:
- A sweep of every Russian route at 320 px, with reduced motion off and on, found nothing scrolling sideways or moving.
- Lighthouse on CI reads 100 in every category on all four routes, LCP 0.81 to 0.83 s. `/about` went from 96 and 2.85 s to 100 and 0.82 s.
- Live, `/` reads 1.02 to 1.04 s and `/ru/` 1.04 to 1.05 s: just past D11's 1.0 s line, where Milestone 3 closed at 0.99 and 1.00.

The numbers are in "Baseline, 2026-12-17, Milestone 4 closed"; details in `.tasks/done/S32-close.md`. The owner removed the `portfolio-kit` block from `eslint.config.js` afterwards (2026-12-17), and its row left `design-system-lint.test.ts`.

**S32's sweep, first PR (2026-12-17).** These are done:
- Post links read `/.//about` as `/about`.
- OmniGrid's table sorts and opens shipments by keyboard.
- Every modal takes focus and gives it back.
- The last eyebrows and blurred backdrops are gone, and the checkout confetti is green.
- `work_index`'s `rows` layout stays as it is (owner, 2026-12-17): kept, still the default, and no published list draws it.
- The Cyrillic text fallback is 94 %: 8 Russian first-screen paragraphs now break lines differently from the web face, against 25 before.

Waiting on the owner then (the glyph names were approved and shipped in S32's close):
- the names of the four glyph buttons;
- the `portfolio-kit` block in `eslint.config.js`.

See `.tasks/done/S32-sweep-1.md`.

**Speed step 2 was measured and not shipped (2026-12-17).** Only the page's own styles in the head leave `/ru/` at 22.5 KB gzip, and Lighthouse reads the same LCP as with the whole stylesheet: both pages take two round trips. Only a page under about 14.6 KB would paint earlier, about 170 ms, and `/ru/`'s markup alone is 12.9 KB. The owner chose to keep it as it is: 0.99 s for `/` and 1.02 s for `/ru/` live, with no markup cut. See `.tasks/done/speed-step-2.md`.

**Version 63 is live (2026-12-17).** Migration 0075 hid the home page's impact_strip claims; they're kept, so one switch in the CMS brings them back. Production runs 75 migrations. The committed snapshots are version 63. Section skeletons replaced the spinners in #274.

**The footer's terminal, the language switch and the work cards (2026-12-17).** From the owner's list. The terminal's button is under the CV in "Reach me", and it opens a desktop-style terminal as a modal `<dialog>` in the middle of the screen. Its styles ship in its own chunk. The language switch is an EN/RU control. Case cards are 9:11 picture to words, with larger text, and a new optional `pictureSide` setting (left, right, alternate) in the CMS. The demo tiles no longer take the cards' two columns. Migration 0075 hides the home page's four claims, keeping the block. It goes out by the runbook as version 63 after the PR merges (`.tasks/done/footer-terminal-cards.md`).

**About's portrait is an interactive card, live in version 62 (2026-12-16).** The owner's two photos are in a square card: the clean one at rest, the second under the pointer (`RevealPortrait`, `src/lib/reveal-card.ts`). The card's styles ship in About's chunk. norav#271 merged with his yes, migration 0074 pointed About at the new photo, and version 62 went out by the runbook at 20:31:22 UTC. The snapshot PR bakes it, along with versions 60 and 61: the owner unpublished `/work/proof` and About's FAQ in the CMS, so Lighthouse no longer measures Proof (`.tasks/done/release-v62-about-card.md`). Before it, norav#270 put the header and the footer's «Pages» on one list. Next is step 2 of the speed work: inline only the first-screen styles.

**The layout is getting shorter (2026-12-16).** The owner agreed to ten decisions on the hero, the cards and the headings (`.tasks/done/compact-layout-1.md`). Stage 1 is the heading scale, which now follows the screen's height, the hero at 94% of the screen, side-by-side case cards, smaller section gaps and case figures no taller than 75% of the screen. Stage 1 merged as norav#267 and was live at 17:14 UTC. Stage 2 makes "Screens from the work." a carousel (arrows, a count, the caption under the picture) and opens case stills full size in the same lightbox (`.tasks/done/compact-layout-2.md`). It is open without `merge-when-green` until the owner says yes to the before/after screenshots.

**Version 59 is live: case studies share their lead screenshots (2026-12-16).** norav#263 (72f32e4) brought migration 0073: Yerkir, Nova Prism, norav.dev and Yerevan Hood name a 1200×630 JPEG cut from their first figure as their link preview, in both languages, and Proof keeps the drawn card. 0073 went on production by the runbook (73 migrations), and version 59 (2efc78ac…, equal to the rehearsal) went out at 13:57:31 UTC. norav#264 gives case cards 800 and 1440 px cuts by `srcset`. `/ru/`'s live LCP of 1.00–1.13 s comes from Vercel's cold edge cache after a deploy, which raises Lighthouse's estimate of the site's server latency; warm, `/` and `/ru/` both read about 1.0 s, so margin is the owner's call (see the note). `measure:live` after the release: 14:08 UTC `/` 0.99 s and `/ru/` 1.00 s (first byte 61 and 64 ms); 16:36 UTC `/` 1.01 s and `/ru/` 1.01 s (first byte 85 ms). See `.tasks/done/release-v59-case-share-cards.md`.

**Version 58 is live: Yerevan Hood is the fifth case study, and /work shows every project (2026-12-16).** norav#261 (82da85d) brought migration 0072: `/work/yerevan-hood` in both languages with five desktop shots, both case lists ending with it, Nova Prism's card with its trading screen, and `/work`'s intro, gallery, numbers and tools brought up to date. Below 768 px a case card's panel sits under its picture, and Proof's card draws the labelled narrow diagram. 0072 went on production by the runbook (72 migrations), and version 58 (92176d62…, equal to the rehearsal with UUIDs masked) went out at 13:18:44 UTC. Next: case share cards from their lead screenshots (`seo.ogImage`, version 59), then the Yerkir redesign and CRM shots after the owner's `make db-pull`. See `.tasks/done/release-v58-yerevan-hood.md`.

**Each page loads its own copy (2026-12-16).** A language's snapshot is baked as a shell, which holds the settings, the collections, the chrome and a summary of each page, and one chunk per page (`vite-content-plugin.ts`, `packages/content-schema/src/content-split.ts`). The prerender preloads the route's shell and page; the client fetches another page's chunk on hover and keeps the current page until it has come. `/ru` preloads 47.6 KB of copy where it preloaded 107.0. `CONTENT_BUDGET` is a shell limit (48 KB, 17 KB gzip) and a page limit (20 KB, 7 KB gzip), checked by `size:check` and by the CMS publish dialog. The committed snapshots and the CMS's documents are unchanged, so Yerevan Hood's version 58 can publish once this is on main. See `.tasks/done/content-per-page.md`.

**Version 57 is live: the Lab's plan is done, with 14 exhibits (2026-12-16).** Arcade (creative-lab#30), whose lobby holds Blast Haulers, Echo and CryoGrid, replaced 2048 and bomber, and Cyber City (#31) joined Games. norav#258 (753c622) gave both a `lab` row under Games, a `lab/<id>` page and a `-v1` poster, and moved the 2048 and bomber pages and rows to the CMS Trash, by migration 0071. 0071 went on production by the runbook (71 migrations), and version 57 (a389e3a5…, equal to the rehearsal with UUIDs masked) went out at 09:53:59 UTC. The snapshot PR baked it and added `/lab/2048` and `/lab/bomber` → `/lab/arcade` to `vercel.json`. See `.tasks/done/release-v57-arcade-cyber-city.md`.

**Version 56 is live: the Lab has 14 exhibits (2026-12-16).** Black Hole (creative-lab#26) and Organic Pattern (#27) are public in the Lab, and norav#256 (47a354f) gave each a `lab` row under Projects, a `lab/<id>` page and a `-v1` poster, by migration 0070. 0070 went on production by the runbook (70 migrations), and version 56 (123324fb…) went out at 08:23:33 UTC on 2026-12-16, a night after #256 merged: the session that merged it ended its turn waiting on CI. Wait in a background task that wakes the session, never on a turn's end. Next: Arcade, which replaces 2048 and bomber (redirects to `/lab/arcade`), then Cyber City. See `.tasks/done/release-v56-black-hole-organic-pattern.md`.

**Version 55 is live: the Lab has 12 exhibits in two groups (2026-12-15).** The owner narrowed the Lab (creative-lab#23): only work whose goal can be justified enters, and the WebGL group is gone, so `/lab` lists Projects and Games. norav#254 (0125124) brought migration 0069, which moved `lab/tactile-glitch` and the tactile-glitch and web3 rows to the CMS Trash and took the WebGL heading off the index. It also gave the schema two groups (it still reads the WebGL heading of versions 52–54) and a temporary redirect, `/lab/tactile-glitch` → `/lab/`. 0069 went on production by the runbook (69 migrations), and version 55 (bec71bca…, equal to the rehearsal) went out at 18:17:23 UTC. creative-lab#25 (98cabfc) then took both exhibits out of the Lab's public build: 12 public, under the limit of 15. `docs/plan/lab.md` has the acceptance rule and the build order: Black Hole and Organic Pattern next (Projects), then Arcade, which replaces 2048 and bomber (redirects to `/lab/arcade`), then Cyber City. See `.tasks/done/release-v55-lab-retire.md`.

**Version 54 is live, and the Lab's tails are closed (2026-12-15).** Version 54 (3dccb4ab…, the same checksum as the rehearsal on a copy) went out by the runbook at 16:13:52 UTC with no migration. norav#252 (242d52a) baked it, and `content-version.json` read 54 after its deploy. It carries #250: a translation's snapshot leaves out any page whose address in it `vercel.json` redirects (`cms/src/lib/served-pages.ts`), so Russian has 14 pages and none of the Lab's, and keeps the `lab` rows for the footer's teaser. Russian gzip went from 33.5 to about 31.3 KB of 34, so English, with 5,987 bytes left at about 270 an exhibit, is now the limit. norav#251 (9e50a54) makes the Translations screen, the publish dialog's warnings, drift, copy-back and Russian previews follow `isServedIn`. It also gives the microphone only to avatar's frame (`LISTENS`), as the camera goes only to Hands-free's (`WATCHES`). creative-lab#24 (977c2d5): legal and QR Tree load Pixi and three.js after the first paint. Mobile LCP went 3.42 → 2.10 s and 2.84 → 1.61 s, measured as #15 and #16 did. Pixi's invisible accessibility button is hidden in every Pixi exhibit, tactile-glitch no longer logs the Pixi 8.21+ BindGroup warning on resize, and the Lab's own deployment sends a top-level visit to norav.dev. The jump to `/about` on `/lab` comes from fast Back/Forward while a frame boots on the shared main thread, not from the site; nothing was changed. See `.tasks/done/lab-tails.md`.

**The Lab has 13 exhibits on the site as version 53 (2026-12-15).** Version 52 made `/lab` and each exhibit's page pages of the site (`.tasks/done/release-v52-lab-pages.md`). Version 53 adds MODULOR, aero and Hands-free (creative-lab#20–#22, the Lab's main at 4f9fd3f). norav#247 (61a181f) brought migration 0068, their posters, and the camera for Hands-free's frame only: every other frame says `camera 'none'`. 0068 went on production by the runbook (68 migrations), and version 53 (16e550a7…) went out at 14:23:59 UTC. norav#248 baked it, and `content-version.json` read 53 after its deploy. Checked live at 1440 and 375 px: `/lab` with 13 cards, the three new pages, and Hands-free's camera prompt from inside its frame. English only: `/ru/lab` still redirects. Left: the Russian content has 512 bytes of gzip left, enough for one more exhibit: past that, the Russian snapshot should leave out the English Lab pages (about 2.2 KB gzip freed). The Lab's standalone deploy still has its own header and footer copies. The `-v1` posters and clips of the rebuilt exhibits can go once no published version names them. See `.tasks/done/release-v53-lab-three.md`.

**The Lab cards are live as version 51 (2026-12-15).** No drafts were pending: on a copy of production, version 49's drafts gave no change. Migration 0065 gave the `lab` rows Creative-Lab's catalog names and lines in English, with Russian marked behind: thermal, globe and avatar renamed (Heat Island Sandbox, Bottleneck Globe, Voice State Cloud), camera and legal with new lines, and qr-tree and web3 added with posters. A `lab` line may now be 200 characters, since camera's and axiom's approved lines pass 160. Version 50 published that at 10:49 UTC, but web3's name is a claim "Do not use" bans, so migration 0066 hid its row and version 51 (3f062212…) went out at 10:56 UTC without it. The `banned-claims` guard lets off only its Web3 pattern in 0065 and 0066. Production has 66 migrations. Still no page draws the `lab` rows. Left for the owner: the Russian lines, tactile-glitch's shorter catalog line, and whether web3 is ever shown, which would first mean changing facts.md. See `.tasks/done/release-v50-v51-lab-cards.md`.

**A6 and version 49 are live (2026-12-15).** #240 merged as f7dce46 and both Vercel deploys succeeded, so A6 is on the site and the CMS. The same merge made the case studies' screens count as sized lazy images (a plain `aspect-ratio: W / H` once a file's size is known). Migration 0064 gave the axiom card in the `lab` collection the line the owner approved, in English, with Russian marked behind it. Version 49, released by the runbook at 08:39 UTC with checksum dd739208…, holds that line and A6's 10 menu `placement` changes. Production has 64 migrations. No page of the site draws the `lab` rows. Left for the owner: the axiom line in Russian, and legal's and camera's lines and a qr-tree row, which differ from creative-lab's catalog. See `.tasks/done/release-v49-and-a6-deploy.md`.

**CMS A6 (2026-12-15): pages are found, shared, redirected and kept; Track A is done.** Page settings preview a search result cut by pixel width and the link card with its share image, both with the site's real fallbacks, count against 70 and 200 characters, and set a canonical, noindex and "include in the sitemap", which the prerender and the sitemap read. A Redirects screen checks loops, chains, hidden pages and dead targets, and lists vercel.json's read-only. Publish puts redirects in the snapshot per language, the prerender writes a stub at each old address, and the 404 route follows one. A rename can redirect the old address. Navigation rows say where they're listed (top, footer or both, backfilled from `footerOnly`). Pages duplicate into drafts, start from a template (blank, case study, landing) and go to the Trash with their sections. Migration 0063 went on production before the merge (63 migrations, still version 48). The next publish will show 10 navigation changes from the backfill, which render the same. B5 is still to come, so Milestone 5 stays open. See `.tasks/done/CMS-A6-seo-structure.md`.

**CMS A5 (2026-12-14): Russian is a workflow with English as the source.** A Translations screen lists pages with their sections and search listings, collection rows, posts and the profile against RU, each missing, behind EN (with what EN changed since the last review) or ready, filtered to what needs work by default, with a count in the nav. A cell opens its item beside EN: the section editor, the row drawer, posts, the profile and page settings show EN read-only with the changed words marked, RU editable, Copy from EN per field, and Mark as reviewed. Saving EN's words puts RU behind; it stays behind until someone saves their own RU or marks it reviewed. The profile has a Russian version of the words a reader sees, laid over EN at publish, so version 47 and older stay valid. Posts in Russian already reached `/ru/writing`, so `src/` is untouched. Migration 0062 (`translation_reviews`, `setting_translations`) went on production before #237 merged as a241e2e, because the CMS reads both tables, so production has 62 migrations. A rehearsal on a production copy showed that A5's publish gives the same content and checksum as before. Nobody has seen the screen on production yet: signing in is the owner's. A6 is next in Track A, started by the hub. See `.tasks/done/CMS-A5-translations.md`.

**Yerkir case and the screens (2026-12-14): live as version 48.** `/work/yerkir` is the fourth case study, written by migration 0061 in English and Russian. The site, the CRM and the Django API with a Bitrix24 sync, with the backend numbers counted on 2026-12-14. Yerkir leads the case lists. Every case shows desktop and phone screen pairs, which `figureSpans.ts` sets side by side from md up, and Nova Prism gets a walkthrough clip. About has the Yerkir role, skills and FAQ sentence. The CV is built by `npm run cv:build`. PR #235 merged as 80c3e2b. Vercel's daily limit held its deploy back until #236's merge (09310c4) deployed. Version 48 then went out by the runbook at 18:53 UTC, with migration 0061: the production dry run matched the rehearsal's 464 changes with the UUIDs masked. The committed snapshot and the sitemap have version 48. Waiting on the owner: CRM shots after `make db-pull` of the anonymized testing copy, and the Proof App recording. See `.tasks/done/yerkir-case-and-screens.md` and `.tasks/done/release-v48-and-a5.md`.

**CMS A4 (2026-12-14): the page being edited is drawn beside the form as the site renders it, and a click on a section opens it.** The page editor has a split view with a resizable divider, phone, tablet and desktop widths, EN or RU and open in a new tab; it remembers whether it was open. Typing draws at once: the open section's values reach the framed site by `postMessage`, and each save has it read the draft again. Hover outlines a section with its block name, a click opens it and focuses its first field, and the open section is outlined and scrolled to. Posts, collections, Theme and Profile get the same panel, redrawn after each autosave. The site's embed mode is a lazy chunk, on only with a valid key inside a frame whose parent is the CMS; `vercel.json` now sends `frame-ancestors 'self' https://cms.norav.dev` instead of `X-Frame-Options`. A panel key is scoped to its page and renews while the panel is open: migration 0060 is on production (60 migrations, still version 47). A5, translations, is next in Track A. See `.tasks/done/CMS-A4-live-preview.md`.

**CMS A3 (2026-12-14): the editor saves as you type and gives everything back.** Sections, collection rows, posts, the theme and the profile autosave about 1.5 s after typing stops, keep unsaved parts on the device and offer them back after a reload, and Save all (⌘S) covers every dirty section. Sections, repeater rows and collection rows reorder by native drag and drop or Alt+arrows, one request per move, with Undo. Sections and rows duplicate (a section also to another page), and Copy from EN fills a section, a row or one field, saved as stale until edited. ⌘K finds any screen, page, section, row, post or file and runs the common actions, backed by `GET /api/admin/search`; "?" lists the shortcuts. Removing no longer asks: an Undo toast, and a Trash screen that restores sections, rows and posts where they were or deletes them for good. No migration, CMS only. A4, live preview, is next in Track A. See `.tasks/done/CMS-A3-editing-flow.md`.

**CMS B4 (2026-12-14): signing in can take a code from an app, the owner sees and ends their sessions and changes their password in Account, and every change can be read in the Audit log.** TOTP is on `node:crypto` with a QR code drawn in `lib/qr.ts`, the secret sealed with `TOTP_ENCRYPTION_KEY`, ten hashed recovery codes and a 5-minute challenge between password and code. Every password or code attempt is counted before it is checked. Writes are limited to 600 per session in 10 minutes, in the database. The session cookie is SameSite=Strict, and the admin has a nonce CSP that TinyMCE loads under. The Audit log filters by kind, date and item, links each entry to its item, shows what a save changed from its revision, and shows B1's failed audits and purges. Migration 0059 is on production (59 migrations, still version 47). Two-factor is off until the owner adds `TOTP_ENCRYPTION_KEY` (`openssl rand -base64 32`) to the CMS's Vercel environment and turns it on in Account. Merged as #227 and deployed: the admin is served under the CSP, and its sign-in page loads with an empty console. B5, the dashboard and health, waits until the owner picks the CMS up again. See `.tasks/done/CMS-B4-security-audit.md`.

**CMS B3 (2026-12-14): versions can be compared, opened and copied back, one page can go live alone, and a publish can be set for later.** History compares any two versions or a version and the drafts, opens an old one, downloads its JSON, and copies a section, a page or the whole site back into the drafts. The editor's Page menu publishes, unpublishes or schedules its page alone, and discards a page's or a section's drafts. Revisions are kept for page settings, sections, posts, collection rows and settings, each with a drawer that puts an older one in the form. The preview shows draft pages, hidden sections and unpublished posts, flagged. Migration 0058 (`publications.scope`, `publish_schedules`, revisions about posts) is on production, at 58 migrations, still version 47. Scheduling is built but off until the owner adds `CRON_SECRET`, of at least 32 characters, to the CMS's Vercel environment and to the repository's Actions secrets. The Vercel team is on Hobby, so `.github/workflows/publish-schedule.yml` calls `/api/cron/publish` every 15 minutes. GitHub stops a scheduled workflow after 60 days without commits. The preview's badge moved into a lazy chunk, which freed about 500 bytes of gzip in the entry (699 left on a Mac). B4, the security audit, is next in Track B. See `.tasks/done/CMS-B3-versions-scheduling.md`.

**The Lab (2026-12-14): audited, rebuilt in the site's design, and planned project by project with the owner.** The owner paused the CMS to look at `/lab/`. The audit, how the Lab is built and how an exhibit is added are in `docs/plan/lab.md`. The redesign is creative-lab PR #4, merged: the site's tokens, faces, header and footer, poster cards, legal full screen, and a lighter index, now live. The owner approved the heading "How it's built" and web3's card line. On 2026-12-14 the owner and a grilling session agreed the plan in `docs/plan/lab.md`, "The plan": three groups (Projects, WebGL, Games), a problem and a 10-second test for each project, honest data, a shared "How it works" panel, a per-project workflow, with legal and QR Tree as the pilots. creative-lab PR #6 took tactile-glitch's made-up studio, results and clients off the live Lab. creative-lab PR #5 fixes legal and axiom on phones, axiom after a resize and the Pixi warnings on leaving avatar, globe and tactile-glitch. The two pilots are merged with the owner's yes on their copy. Legal (creative-lab #9) keeps a streamed answer from moving the page and shows the layout shift the browser measured. QR Tree (#10) is a tree whose crown is a QR code that tests prove scans, downloadable as SVG or PNG. That makes eleven public exhibits, and the Lab's checks now allow up to 15. Legal is live. Vercel refused #10's deploy because the account had reached its deployment limit, so QR Tree waits for the Lab's next deploy. This repo adds a `/ru/lab` → `/lab/` redirect. `merge-when-green` now ignores a Vercel status that failed only on the daily deployment limit. With the owner's yes (2026-12-14), session branches (`claude/**`) no longer deploy to Vercel (`git.deploymentEnabled` in `vercel.json` and `cms/vercel.json`, and in the Lab's), so only merges to `main` deploy. "Vercel – norav" and "Vercel – norav-cms" therefore stay off `main`'s required checks: a session's PR never gets them. `ci` and "CMS and schema" are the required ones. See `.tasks/done/lab-audit-redesign.md` and `.tasks/done/lab-pilots.md`.

**CMS A2 (2026-12-14): blocks declare the fields the best CMSes have, and the Composer builds a section from parts.** Rich text (bold, italic, link, line break, checked by an allowlist and drawn as React elements), links with a page and anchor picker, dates, colours with a contrast hint, slugs, tags, references resolved at publish, galleries and media by kind. Required, lengths and number bounds are read from the Zod schemas, with counters and errors at the field; `when` and half-width fields; the anchor is editable in a section's settings. The Composer block (nine kinds of part, two columns, three grounds, a lazy lightbox) is registered and offered in Add section, and placed on no published page until the owner writes its copy (G3). No migration. The entry script is nearly full: `main` had 27 bytes of gzip left on CI, the Composer's line in the registry costs about 28, and the logo's coordinates, rounded to tenths with the same pixels, freed 70, so about 70 are left on CI (194 on a Mac). The next change that adds to the entry frees room first; the post page (1.6 KB) and `PageHead` (2.6 KB) are the largest pieces of the site's own code in it. A3, the editing flow, is next in Track A. See `.tasks/done/CMS-A2-field-kinds.md`.

**CI's Lighthouse LCP flake (2026-12-14): fixed by moving to `@lhci/cli` 0.17.0, which pins Lighthouse 13.8.0.** About one run in fifteen read a text LCP at 2.5–3.0 s while its FCP held at about 0.82 s, and when `median-run` picked that run, an unrelated PR stopped (B1, B2). Lighthouse 13.6 treated the LCP as the first paint only when its trace timestamp equalled the FCP's to the microsecond, and Chrome sometimes stamps the FCP 1 µs early; 13.8 allows 10 µs. The 4 slow runs among B1's and B2's 60 were exactly the 4 with that 1 µs gap. On saved traces of the five routes, 13.8 scores everything else the same, so the limits and the 13.6 baselines below still compare. See `.tasks/done/lhci-lcp-same-frame.md`.

**CMS B2 (2026-12-14): the library describes, finds and looks after its files.** Each file has a name, alt text and a caption per language, a source and licence, tags, a focal point and a video poster. Migration 0057 adds them, moving each old alt (a file name) into the name, and production is at 57 migrations. Search, filters, sorting and paging run on the server. Bulk tag, download and trash work, and uploads queue with a retry per file. A 30-day trash restores files, "Unused" clears what nothing uses, and Replace keeps references. Publish adds the focal point beside library images, which the site crops by. Missing alt is a warning in the publish dialog. B3, versions and scheduling, is next in Track B. See `.tasks/done/CMS-B2-media.md`.

**CMS A1 (2026-12-14): the editor loses nothing silently.** Drafts are held per section and per language, and Save sends every dirty language at once. Structural actions keep unsaved text, the selection and the focus. Saves of sections, rows, posts and settings check their version atomically in one transaction (settings by `updated_at`, no migration). A 409 offers a reload with the person's text beside the saved one, and a 401 opens "Sign in again" and retries. `useConfirm` and a toast with Undo are in `cms/src/components/ui`, there for Track B too. The CMS now has component tests under jsdom and route tests on PGlite. A2, the new field kinds, is next in Track A. See `.tasks/done/CMS-A1-editor-fixes.md`.

**CMS B1 (2026-12-14): publishing is safe to run twice, and the admin says what the live site bakes.** Publish and restore run in one locked transaction (`withTransaction` in `cms/src/lib/db.ts`, #218). The publish dialog lists where Russian is behind English, meters each language against `CONTENT_BUDGET` (now in `packages/content-schema`) and holds a publish past it. The site ships `content-version.json`, which the header compares with the latest publication: live, building, behind or no deploy hook. Each publication keeps its hook result (migration 0056, production at 56 migrations). Failed audit writes and file purges leave audit rows for B5. B2, the media library, is next in Track B. See `.tasks/done/CMS-B1-publishing-safety.md`.

**2026-12-14: Milestone 5, the CMS, is planned and running as two tracks.** The owner liked the admin's redesign (PR #214) and asked for every improvement, every unfinished piece of logic and what the best CMSes have, all of it added. Their calls: two parallel tracks, no AI assist, the owner as the only user, no analytics. `docs/plan/cms-roadmap.md` has the audit, the comparison with Sanity, Storyblok, Contentful, Payload and others, eleven stages (A1 to A6 for the editor, B1 to B5 for the library, publishing and admin), the file ownership and the rules. A1 and B1 start first.

**2026-12-14: the owner turned Milestone 4 toward richer pages, and S32 is paused.** The owner finds comp B "empty and boring", with too little content, and saw the sessions delete the CMS blocks they had added instead of using them, while most of the time went to measurements and records. Their calls: keep comp B and make it bolder; the CMS admin redesign and the site's blocks in two parallel sessions; a simpler process. The checks are now `tsc`, lint, tests, the build, `size:check`, `chunks:check` and a look at 1440 and 375 px in both languages, `motion:check` only when motion changes, and one short note per session (`CLAUDE.md`, "Session rules" in `docs/plan/README.md`). S33 rebuilds the deleted blocks in comp B and places them; S32's sweep waits, its open items still in its prompt.

**S33 (2026-12-14):** ten block types are back in comp B (`src/components/sections/s33/`), registered and editable, and version 47 places 17 sections with them across home, `/work`, the case studies, `/about` and `/contact` (migration 0055, production at 55 migrations). The content budget is 92 KB raw and 28.5 KB gzip. See `.tasks/done/S33-rich-pages.md`.

**Milestone 4 is planned, 2026-12-13: S24 to S32.** The owner said the design looks poor and asked for a "super business card". Two grilling rounds settled it: the Goal stays, the look is redesigned from three comps the owner picks in S24 (one light), the home page becomes hero with the photo, three large case-study cards, the four numbers, three roles and contact, and the demos move to `/work`. D4, D5 and D14 changed under G7, and "a light theme" left the non-goals. The design is `docs/plan/milestone-4.md`, and the table and rules are in `docs/plan/README.md`.

**S24 is done, 2026-12-13: the owner picked comp B, "Night portrait".** Three comps of the home page, A · Index (light, Onest), B · Night portrait (dark, Sofia Sans) and C · Tuff (a rose-tuff colour field, Geologica), were built as static pages on `claude/s24-comps` (draft PR #198, closed unmerged) and checked on `site-built` at 1440, 1024, 375 and 320 px in both languages: no sideways scroll and an empty console in all 24 views. The owner said yes to B, to A's four numbers as one sentence with their sources, and to B's faces. D5 now holds the palette (ground `#0F131E`, ink `#F1EEE8`, coral `#FF6A4D` for actions, green `#6FD08C` for the open dot) and the faces (Sofia Sans Extra Condensed, Sofia Sans, JetBrains Mono). `docs/archive/plan/prompts/S25-tokens-and-type.md` holds the token values, and the gap S25 has to close: `deriveThemeTokens` fixes the text colours and would put white on coral, 2.83:1. Nothing ran on production; details in `.tasks/done/S24-comps.md`. S25 is next.

**S25 is done, 2026-12-13: comp B is the design system, live with version 41.** PR #200 put comp B's palette, faces and fluid type and spacing into `packages/design-tokens`, and `deriveThemeTokens` now gives comp B's table from any three colours on a dark ground, with the label on the accent the better of white and the ground (`#0F131E` on coral, 6.55:1). Sofia Sans Extra Condensed and Sofia Sans are self-hosted, one variable file per script, and local fallback faces are sized so a line wraps where the web face's does: Arial Narrow Bold or Liberation Sans Narrow for headings, and where neither is installed (most Android phones, Windows without Office, CI's Linux runner) Arial Bold, Liberation Sans Bold or Roboto Bold scaled to the condensed face's line lengths. Measures are em, not `ch`. An English page fetches no Cyrillic face. `motion:check` with the faces held 3 s read no failure in 156 views, and plain in 208. Lighthouse CI on the merged code, against `main`'s run on the same runner: CLS on `/` 0.004 to 0.000, LCP within 0.04 s on all five routes, `/about` 96 both times. Live after #200's deploy, `measure:live` read `/` 1.00 s and `/ru/` 0.99 s, where Milestone 3 closed. Migration 0050 saved comp B's three colours, and version 41 published them: 78 changes, all in `settings.theme`, the same on the rehearsal and on production. `docs/DESIGN_SYSTEM.md` is rewritten. Left for later: 700 has no class (S26 decides how a heading gets it), the share cards still draw in Inter, the favicon `public/norav-logo.svg` keeps the old green and navy, the demo posters were recorded under the old navy, and the widgets' selected states take the second colour, now green, where D5 keeps green for the open dot. The numbers are in "Baseline, 2026-12-13, S25"; details in `.tasks/done/S25-tokens-and-type.md`. S26 is next.

**S26 is done, 2026-12-13: every page sits on comp B's grid, and the Lab is in the footer, live with version 42.** PR #202 gave the tokens comp B's page, 1440 px with the gutter inside (`--container-page`, content 1,280 px from 1,600 px up, as comp B's `.wrap` is, not the 1440 px of content the prompt said), 12 columns and a fluid column gap, and one primitive, `PageGrid`, so the nav's logo and every section now start at the same x at every width (at 1920 px they were 400 and 320). A heading size carries its own weight (`text-heading-display` 800, the others 700, the thesis 600), so 700 needs no class and the lint is unchanged; buttons get a type role in S27. The footer is the page's one `contentinfo`, on the 12 columns: who and how, Pages, Reach me, the Lab card with its static poster (columns 9 to 12 from 1280 px), then the terminal's button and the terminal, tabbing in that order at every width. It stays mounted, hidden and empty on a 404, so its link handling survives one. The terminal is restyled; power-on and `pipeline` are unchanged. `/site` and `/ru/site` draw NotFound, the prerender skips them, and the CMS preview of `site` opens the home page. Migration 0051 moved the Lab teaser from the home page to `site`, between the footer block and the terminal, and version 42 published it: 82 changes, all that move, the same on the rehearsal and on production with the same checksum. `motion:check` read no failure in 624 views (plain, `--hold-ms 3000`, the Sofia faces held). Left for later: the Lab's old page form and its WebGL specimen still ship, drawn by nothing published; deleting them waits on the owner (G4). The terminal button's words still live in `site_footer`. The numbers are in "Baseline, 2026-12-13, S26"; details in `.tasks/done/S26-shell.md`. S27 is next.

**S27 is done, 2026-12-13: the hero is comp B's first screen, live with version 43.** PR #205 merged as 8439a66. The name is set large in the display face, a word to a line, split from the published eyebrow at its first " · ", so no copy changed. Under it come the role and the open-to-work line beside a green dot, the thesis as the one H1 with its highlighted run in the quieter ink (coral is for actions, D5), the line of proof, and two buttons in a new `type-button` role (700 at 1rem, 50 px tall, coral with the ground's colour for words, hover `primary-400`). The portrait is a new optional `photo` field on `hero`, a path in the site's own folder that defaults to `/about`'s file, so a version published before the field shows it. From 640 px it bleeds off the right edge under the nav, fading into the ground; below, it stands in columns 9 to 12 beside the role. It asks at low priority with a 360 px copy for a phone, so on a phone the LCP is still the line of proof, and from 1024 px it is the portrait. S14's "Systems under the interface" drawing left the hero, with its motion module, tests and chunk rule, since comp B puts the portrait there. `SiteLink` now decides for the hero's buttons and the numbers' proof links whether a path stays in the app, so a button to `/cv` or `/lab/` loads a document. The site's Tailwind no longer scans `.tasks/` and `docs/`, whose prose named 51 classes no code used: that took the stylesheet from 151 bytes of gzip left to 788, and 769 are left after the hero's last rule. Locally, Lighthouse mobile, median of 3: `/` 0.78 s before and after, `/ru/` 0.79 s before and 0.80 after, CLS 0 and 0.004; desktop preset 0.60 and 0.69 s. No migration: the photo's default is the content, and version 43 published it, 2 changes, the hero's `photo` in each language. Live after #205's deploy, `measure:live` read `/` 0.99 s and `/ru/` 0.97 s, against 1.00 and 0.99 after S26's. The numbers are in "Baseline, 2026-12-13, S27"; details in `.tasks/done/S27-home-hero.md`. S28 is next.

**S28 is done, 2026-12-13: the home page's case studies are comp B's large cards, live with version 44.** PR #207 merged as c30cf1c, and migration 0052 and version 44 turned the cards on. `work_index` has a `layout` setting, `rows` by default, so the merge changes nothing published, and each item an optional `image` media field that publish sizes from the library, as it sizes a case study's figures. A card is a band at the content's width, the item's picture, else the first figure of the page's case study (today's files), else its diagram, else a demo's first frame, with a raised panel over its lower-left edge: the title as the card's one link, the description, the stack and the list's existing "read" line. No new words, so no copy review. Proof App's band is its judging-queue drawing, labelled from 768 px with S18's hover packet, wordless on a phone. A picture's box has its ratio from the first paint, and only the cards' lazy chunk reads `image-sizes.json`. 0052 sets only the home page's list to cards; `/work`'s, which shares the anchor, stays rows for S30. Locally, Lighthouse mobile, median of 3, with the cards: `/` 0.78 s and `/ru/` 0.79 s, as before, CLS 0.0001 and 0.0058; the pages weigh 98 KB more, the two lazy screenshots. The numbers are in "Baseline, 2026-12-13, S28"; details in `.tasks/done/S28-case-study-cards.md`.

**S29 is done, 2026-12-13: the rest of the home page is comp B, and the demos left it, live with version 45.** PR #209 merged as 5048229, and migration 0053 and version 45 put it live. Under the case studies, a coral line, «Four demos you can run in the browser» / «Четыре демо, которые работают прямо в браузере», links to `/work` (D4), from two new optional `work_index` fields, `linkLabel` and `linkHref`; the owner approved the words (G3). The four numbers are comp A's claims in comp B's display face, each with its source beside it, and still link to their proof. The roles are the three newest in comp B's columns, through a new optional `experience.settings.limit`; "Весь опыт" now goes to `/ru/about`, since a setting's link skipped the language prefix (`resolveLink`). The contact is comp B's coral field, on the home page and as `/contact`; the clock's comparison has its own line in a box two lines tall, because in mono it wrapped after hydration in half-hour time zones. Both links an editor types share one rule (`linkTarget`: a site path, a `#anchor` or https), so the roles' link no longer takes `javascript:`. 0053 soft-deleted the home page's demos list, wrote the line, moved the claims below the case studies and set three roles; `/work` is unchanged. Locally, Lighthouse mobile, median of 3: `/` 0.75 s before and 0.78 after, `/ru/` 0.79 both, `/contact` 0.77 both, CLS as before. The numbers are in "Baseline, 2026-12-13, S29"; details in `.tasks/done/S29-numbers-roles-contact.md`. S30 is next.

**S30 is done, 2026-12-13: `/work`, `/about` and `/writing` are comp B, the imported kit is gone, and a link can land on a section, live with version 46.** PR #211 merged as bf8474a, and migration 0054 and version 46 put it live.
- `/about`: the name is a title card beside a frameless portrait, asked for at low priority from the hero's 360 px copy, so the LCP is text and the stylesheet is inlined. The roles, stack and questions sit on `PageGrid` with no eyebrows or rules.
- `/work`: the case studies are S28's cards, and the demos are a new `tiles` layout of `work_index`, two across from 768 px, each with its first frame and S18's clip on hover or focus.
- `/writing`: the site's own `Writing` now draws up to three posts as cards under one title. The kit is deleted: its sections, three stylesheets, the laptop scaler, and the prerender's kit stylesheet and check.
- A link keeps a fragment that names a section of its target page (`useRouterLinks`), and the page lands on that section by its `data-section` anchor (`useScrollToTopOnNavigate`), on arrival and on the reader's own page too. The home page's line now goes to `/work#demos` (D4).
- From the reviews:
  - A post's date reads in UTC, so hydration agrees in any time zone; the rule is now in `CLAUDE.md`.
  - A post marks only its own words with its language.

Locally, Lighthouse mobile, median of 3:
- `/about` 2.86 s before, 0.75 s after.
- `/ru/about` 3.30 s before, 0.79 s after.
- `/writing` 0.90 s before, 0.75 s after.
- `/work` and `/contact` 0.78 s, as before.
- Performance 100 and CLS 0.0001 on all five.

Lighthouse CI's limit on `/about` is now 900 ms. The numbers are in "Baseline, 2026-12-13, S30", and the details in `.tasks/done/S30-inner-pages.md`.

**S31 is done, 2026-12-14: the case-study and demo pages are comp B, with no migration and no publish.**
- The case studies lost their eyebrows and hairline rows: the title is the page title, each part a display heading in four columns beside its text in eight, the metrics in the display face, the diagram's run buttons comp B's outline button. The demo pages' frame has no eyebrow and sits on `PageGrid`.
- The widgets and their blueprints changed together through the constants they share: no window dots or glows, each demo's action comp B's primary button, a chosen option in the ink, numbers in ink mono and their labels in the text face, green only for a live state or a category. NexusRoute's map picture and the `/work` clips were taken again as v2.
- Moving the chips into the text face moved them when the face landed: Lighthouse read a CLS of 0.014 on `/work/proof`. Proof's and MerchForge's chips now sit in cells wider than the widest chip in either face (`CHIPS`), and NexusRoute's metric labels keep to one line. `CLAUDE.md`'s font-swap rule now names the phone widths `motion:check` skips.
- From the reviews: FilterGraph's labels are no longer skipped headings, its options say which is chosen, the price slider has a name; the checkout's labels are tied to their fields.
- Locally, Lighthouse mobile, median of 3: the three case studies and FilterGraph read 0.75 to 0.78 s before and 0.78 s after, CLS 0.0001, accessibility 100 on all five (FilterGraph 93 before).

The numbers are in "Baseline, 2026-12-14, S31", and the details in `.tasks/done/S31-case-and-demo-pages.md`. S32 is next.

| Session | Status |
| --- | --- |
| S24 Comps | Done. The owner picked B, "Night portrait"; D5 records it |
| S25 Tokens and type | Done, 0050 on production, version 41 live. Comp B's palette, the Sofia faces with fallbacks sized to them, fluid type and spacing |
| S26 Shell | Done, 0051 on production, version 42 live. Comp B's 1440 px page on 12 columns (`PageGrid`), heading sizes carry their weight, the nav and footer rebuilt, the Lab in the footer, `/site` never a page |
| S27 Home hero | Done, version 43 live, no migration. Comp B's hero: the name large, the role and open-to-work line, the H1, two `type-button` buttons, the portrait as a `photo` field that defaults to `/about`'s file, low priority, bleeding off the right from 640 px |
| S28 Case-study cards | Done, 0052 on production, version 44 live. A `layout` setting on `work_index` (`rows` or `cards`) and an `image` per item, sized at publish; comp B's cards with the screenshot or the diagram as a band and a raised panel over it |
| S29 Numbers, roles and contact | Done, 0053 on production, version 45 live. Comp A's claims in comp B's face, the three newest roles in columns (`limit`), the coral contact field, and a line to `/work` where the demos were (`linkLabel`, `linkHref`) |
| S30 Inner pages | Done, 0054 on production, version 46 live. `/about`'s name card and unframed portrait at low priority, `/work`'s cards and demo tiles, the site's own `Writing` with the kit deleted, and a link that lands on a section (`/work#demos`) |
| S31 Case-study and demo pages | Done, no migration and no publish. The case-study and demo pages in comp B, the widgets and their blueprints restyled together through the constants they share, chip rows in cells that no face moves, the map picture and the `/work` clips taken again |
| S32 Sweep and close | Paused, 2026-12-14, for S33 |
| S33 Rich pages from CMS blocks | Done, 2026-12-14: version 47 |
| Milestone 5, CMS | Done, 2026-12-18: Track A (A1 to A6) and Track B (B1 to B5), `docs/plan/cms-roadmap.md` |

**Milestone 3 is done, 2026-12-13: S13 to S23.** S23 closed it in two PRs. #192: the terminal powers on over 200 ms (none under reduced motion), and `pipeline` prints the publish pipeline in boxes from the diagram's own spec and published labels, in English or Russian, within the 320 px terminal. Migration 0049 soft-deleted the six block types nothing placed. The animation sweep put every transition on named properties and the motion tokens. The Merch toggle's knob slides by transform. A local `Inter Tight Fallback` face, sized to Inter Tight 900, ended the `/writing` and `/ru/work/` font-swap shifts. #193, after 0049 was live, took the six types out of the registry, the site, the CMS import and the kit stylesheets. Production: 49 migrations, version 40 unchanged, since the dry run read 0 changes. `motion:check` read no failure on any of the 26 routes, plain or with motion, widget, diagram and font files held. **After the close, the owner asked for the recommended follow-ups (2026-12-13):** `Inter Fallback` for body text, and a picture of NexusRoute's map at rest in its blueprint (`scripts/map-picture.mjs`), which took its local Lighthouse LCP from 5.01 s to 3.63 s and performance from 82 to 90. On norav.dev after #195 merged (Lighthouse 13 mobile, median of 3): `/demos/nexusroute` 100 with LCP 1.54 s and CLS 0 (S22's after: 86 and 4.17 s), `/ru/demos/nexusroute` 100 with 1.10 s; `measure:live` held `/` at 0.98 s and `/ru/` at 1.00 s. Lighthouse's simulation still counts the entry and fonts that start before the picture paints at about 50 ms. A demo whose code fails to load, or that breaks, now says so at the top of its stage, with a button that reloads the page; the owner approved the words in both languages (G3). The closing numbers are in "Baseline, 2026-12-13, Milestone 3 closed"; details in `.tasks/done/S23-terminal-sweep-close.md`. **Milestone 3 in short:** motion tokens and `Enhance` (S14), a diagram kit that draws systems from data, with three case-study diagrams (S15, S16), one WebGL specimen (S17), pictures in the work index (S18), evidence links and a time axis (S19), view transitions and a local clock (S20), drawn post covers and one share-card renderer (S21), demo blueprints with error recovery (S22), and the terminal, the cleanup and this sweep (S23). The landing page still paints in about a second live. S22 gave each demo page a blueprint of its widget while the widget's code loads. A demo block is a lazy chunk holding its frame (label, heading, description, pills) and the widget at rest drawn in HTML on the widget's own classes, both prerendered, `aria-hidden` and `inert`; it matched the live widget's height at 17 widths from 320 to 1920 px in both languages. The widget mounts in the browser, at once in the first screen and within a screen of the viewport further down, fades in over the blueprint (at once under reduced motion), and a widget whose chunk fails or which throws brings the blueprint back instead of taking down the page. `/work/proof`'s LCP is now the frame's description, which never waits on the widget, and the route is in Lighthouse CI; the numbers are in "Baseline, 2026-12-12, demo pages". On a phone NexusRoute's map now opens the stage, so Lighthouse takes a map tile as its LCP and simulates it at 5.0 s, against 3.65 s for the description before, though the tiles arrive sooner; the follow-up is a picture of the map in its blueprint. The entry has more room than before: one import per demo replaced the placeholder. Nothing ran on production; details in `.tasks/done/S22-demo-pages.md`. S21's covers were checked live after its deploy: `/writing/` and `/writing/baked-content/` serve the cover as `image/svg+xml`, and `/og/writing/baked-content.png` draws it above the title. S21 drew each post's cover from the post: one band per section, as long as its word count against the longest, broken where an h3 starts, its dashes seeded by the slug. The build draws it (`src/content/post-cover.ts`, called only by `entry-server.tsx`) and `prerender.mjs` writes it to `/covers/writing/<slug>.<hash of the body>.svg`; the page gets only the path, so the cover cost the entry about 220 bytes of gzip. It shows on `/writing` and above the post, `alt=""`, in a 4:1 box the page reserves; a cover uploaded in the CMS still wins, and a post edited since the build hides its picture rather than showing the old one. The post's share card draws the same SVG over its title. `og.png` is drawn by the same satori renderer (`node scripts/share-cards.mjs`); every line's box matched Chrome's within 1 px, and `generate-share-card.mjs` is gone. `release` now says, in its dry run and before it publishes, where English changed since the live version while Russian, worded on its own, didn't, and goes on. Nothing ran on production; details in `.tasks/done/S21-covers-and-translations.md`. S20 joined the pages. A link the router follows moves inside `document.startViewTransition`: the page crossfades over 150 ms and a work row's title travels into the next page's H1, with the crossfade alone under reduced motion. Its 0.5 KB chunk and the next page's sections are fetched on hover, focus or touch, and a click that would wait more than 400 ms goes as before. `404.html` maps every published page, with the address asked for as a dead end beside the nearest one. The contact block tells the time in Yerevan, how far ahead of or behind the reader, the minute in rust; the prerendered line holds its final size. A click's Event Timing reads 16 to 24 ms, against 16 to 32 for the same clicks on `main`. 0048 and version 40 put the time line live; details in `.tasks/done/S20-between-pages.md`. S19 linked each home number to its proof and drew `/about`'s roles on one time axis; 0047 and version 39 put them live, and after that deploy `measure:live` read `/` 0.99 s and `/ru/` 0.97 s; details in `.tasks/done/S19-evidence-and-time.md`. S18 gave each row of a work index a picture under its title, in a 16:10 box the page reserves, with no new words. A case study's row draws its diagram small from the same spec, and on a mouse or keyboard focus a chunk under 1 KB gzip runs its packet once. A live demo's row shows the demo's first frame, and plays five seconds of it in use while held, from WebM and MP4 clips within 400 KB that `npm run record:demos` records from the built site. Nothing loads for a tap, reduced motion or Save-Data, and no clip is requested before a hover or focus. Locally `/` and `/ru/` read 0.80 and 0.82 s in Lighthouse, `/work/` 0.79. Nothing ran on production; details in `.tasks/done/S18-home-index.md`. S17 put the site's one WebGL piece on the Lab teaser. The poster, five glass vessels on a copper wire, is an SVG drawn in code and sits in the prerendered page. After `load`, on a device `canRunHeavy` allows, a 5.1 KB gzip chunk raymarches the same specimen onto it. The chunk measures its first frames unseen and falls back to a contour field, then to the poster. It draws only while measuring or while the light follows a mouse. Locally `/` and `/ru/` still read 0.78 and 0.79 s, as in "Baseline, 2026-12-08, home LCP". Nothing ran on production; details in `.tasks/done/S17-lab-specimen.md`. S16 drew Proof App's judging queue on `/work/proof`, before and after, with a run where Realtime drops and polling brings the verdict back, and Nova Prism's API contract on `/work/nova-prism`, where a route outside the contract is refused. The kit gained a line through the lane to a step, a single step that is down, and a run that resumes elsewhere after a loss, and every cross now sits on the border where its packet is stopped, which also moved the one in `/work/norav`'s Invalid block run. 0046 and version 38 put them live; details in `.tasks/done/S16-queue-and-contract.md`. S15 drew the publish pipeline on `/work/norav` with a kit that draws systems from data: an SVG in two layouts, a figure a screen reader reads as steps under their systems, and three runs whose motion arrives after `load` in a 2.0 KB gzip chunk, gentle under reduced motion. 0045 and version 37 put it live; details in `.tasks/done/S15-diagram-kit.md`. S14 gave motion its tokens and `Enhance`, which renders a visual's static form first and fetches its motion after `load`, near the viewport and on idle. From 1024 px the hero draws "Systems under the interface" beside everything under the thesis, and a 1.2 KB gzip chunk sends one request through it. (S27 removed it: comp B puts the portrait there.) A test fails on any class with no CSS and no code selecting it. The first paint is `main`'s: the same LCP and no more CLS locally, and the same font-swap shifts on phones. The drawing's code loads as a lazy component, so the entry is 103.3 KB gzip of 104.6. Details in `.tasks/done/S14-motion-system.md`. PR #171, from S15's session, puts the site's stylesheet in the head of every page whose first screen is text, so its first paint asks for nothing but the page: locally `/` reads 0.78 s against 0.90, and CI's LCP limit on `/`, `/ru/` and `/work/norav` is 0.9 s, down from 1.0. `/about` and `/ru/about`, whose first screen is the photo, link the file as before. On production after the merge `/` read 1.01 and 0.97 s, against 1.06 and 1.03 before, and 0.98 s after version 37's deploy, with `/ru/` at 0.95, so it still sits on D11's 1.0 s line. Details in `.tasks/done/home-lcp.md` and "Baseline, 2026-12-08, home LCP". S13 moved the site to Node 26, took the `projects` and `terminal` strings out of the entry, and added `chunks:check`, `measure:live` and Lighthouse CI on four routes; details in `.tasks/done/S13-guardrails.md`. Eleven short sessions, S13 to S23, make the site show the work as well as tell it: one purposeful animated or interactive idea per section, systems drawn in code, one WebGL piece, and a landing page that still paints in under a second. The table is in "Sessions" in `docs/plan/README.md`, the design in `docs/archive/plan/milestone-3.md`, and each session's prompt in `docs/archive/plan/prompts/`. "Decided 2026-12-04: Milestone 3" below says what the owner changed.

| Session | Status |
| --- | --- |
| S13 Guardrails and room | Done, version 36 unchanged |
| S14 Motion system | Done, version 36 unchanged |
| S15 Diagram kit and the publish pipeline | Done, 0045 on production, version 37 live. The publish pipeline drawn on `/work/norav` |
| S16 The queue and the contract | Done, 0046 on production, version 38 live. Proof's judging queue and Nova Prism's API contract drawn |
| S17 The Lab specimen | Done, version 38 unchanged. The WebGL specimen on the Lab teaser, over a drawn poster |
| S18 The work index comes alive | Done, version 38 unchanged. Schematics on case study rows, recorded clips on live demo rows |
| S19 Evidence and time | Done, 0047 on production, version 39 live. Each home number links to its proof, `/about` draws the roles on one time axis, a chosen tool lights its roles |
| S20 Between pages | Done, 0048 on production, version 40 live. Transitions between pages, the 404 map, the time in Yerevan on the contact block |
| S21 Covers, one renderer, translations | Done, version 40 unchanged. Post covers drawn from the post, `og.png` by satori, `release` warns when Russian falls behind |
| S22 Demo pages | Done, version 40 unchanged. A blueprint under each demo while its code loads, demos mount when near, `/work/proof` in Lighthouse CI |
| S23 Terminal, sweep and close | Done, 0049 on production, version 40 unchanged. The terminal powers on and prints `pipeline`, six unused block types gone in two steps, every transition on the motion tokens |

**Milestone 1 is done, 2026-11-21. Milestone 2 is done, 2026-11-28: S9 on 2026-11-22, S10 on 2026-11-23, S11 and S12 on 2026-11-28.** The follow-ups are at the end of `.tasks/done/S12-extras.md`. Three were done on 2026-11-28 and 29, in `.tasks/done/S12-followups.md`: the terminal's strings and MerchForge at 320 and 375 px are fixed, and `/work/norav` gives the home page's LCP as under a second since version 35. S12:
- the site is in Russian at `/ru`, version 34;
- the first post is live at `/writing/baked-content` (English, linked from the footer and `/work/norav`);
- the baked snapshot left the entry chunk, one chunk per language;
- no testimonials, for lack of material. Every page but `/` unfurls with its own share card, drawn at build time; the Lab's cards arrive in a short cascade; `/work/norav` counts "30+" API routes. S11 shipped no generated image: the Lab teaser's plate fields wait, empty. Details are in `.tasks/done/S11-media-and-motion.md`. The CMS restores any published version as a new one, shows a section's earlier texts, and gives each page a share image. Details are in `.tasks/done/S10-cms-depth.md`. The home page has a Lab teaser fed by a CMS catalog. The site wears the owner's new palette (D5). Each Lab exhibit loads only its own scene stylesheet. Details are in `.tasks/done/S9-lab-teaser.md`. Sessions start each other and run production themselves (D20–D24 in `docs/plan/README.md`).

| Session | Status |
| --- | --- |
| S1 Truth patch | Done |
| S2 Baseline and cleanup | Done. Nothing ran on production except the owner's read-only dump |
| S3 Facts and content model | Done, version 27 live |
| S4 Deletion and speed | Done. D11 met on the live site, version 27 unchanged |
| S5 New site structure | Done, version 28 live. D11 holds on the live site |
| S6 Case studies | Done, version 29 live. Proof App has no footage |
| S7 Creative-Lab | Done, live at `norav.dev/lab`. Ten exhibits. `creative-lab` stays private, the owner's call on 2026-11-21 (D18) |
| S8 Launch | Done. The repo is public since 2026-11-21, after a full-history scan of a mirror clone. Security headers on the site and the CMS |
| S9 Lab teaser | Done, version 31 live. Lab catalog and teaser, facts that drifted, the new palette. `creative-lab`'s page stylesheet went from 536 KB to 183 KB |
| S10 CMS depth | Done, 0039 on production, version 31 unchanged. History and restore in the admin and in `release`, a section's earlier texts, a share image and its alt per page |
| S11 Media and motion | Done, 0040 on production, version 32 live. Share cards per page, motion polish, "30+" routes. No generated plate: the owner chose not to wait on it |
| S12 Extras | Done, 0041 and 0042 on production, version 34 live. The snapshot out of the entry chunk, the first post, the site in Russian. No testimonials: none were sent |

## Lab, as of 2026-11-16

- **Live at `norav.dev/lab/`**, served by a rewrite in `vercel.json` (`/lab`, and `/lab/(.*)`, which is the form that also matches `/lab/`) to `https://creative-lab-rho.vercel.app/lab/`. The site loads none of the Lab's code: the entry files are `index-B8iELwjk.js` and `index-8nclQgAU.css`, before and after.
- **Repo and project:** `Noro97/creative-lab` (private), main at the merge of #2. Vercel project `creative-lab` in `noro97s-projects`: root `.`, Node 26.x, install `pnpm install --frozen-lockfile`, build `pnpm build:lab`, output `apps/portfolio/dist`, all from the repo's own `vercel.json`, Git connected, so a push to `main` deploys. Its unique deployment URLs sit behind Vercel Authentication; the production domain is public.
- **Public ten (D8):** thermal, camera, avatar, globe, tactile-glitch, web3, axiom, legal, 2048, bomber. Landing & Brand Sites and Components & Case Studies have none. The list is `packages/catalog/src/public-exhibits.json`; the other twenty stay in dev, Storybook and the plain build, and a plain `pnpm build` still builds them. The reasons are in the Lab's README and in `.tasks/done/S7-creative-lab.md`.
- **Measured** on the live site at 1440 px and 375 px (DPR 3, CPU throttled 6x, GPU not throttled, an Apple M5): see the done file. This is a floor for a mid-range phone, not proof of one.
- **Stylesheets, since S9 (`creative-lab` #3):** the page loads one sorted utilities sheet, 183 KB raw and 49 KB gzip (it was 536 KB and 94 KB). Each exhibit's scoped scene CSS, 290–2,713 B, loads with the exhibit through `withScene` in `packages/catalog/src/catalog.ts`. The public build leaves out the hidden exhibits' sources with `@source not`. Utilities can't be split per exhibit: a later sheet's duplicate class beats an earlier responsive one (see RETRO). `check-exhibits` and `check-public-build` enforce all of this.
- The Lab's CI runs lint, types, tests, both builds and `check:lab`, which reads the finished public build for `.glb` files and the hidden exhibits' titles. There is no `merge-when-green` there: read the checks and merge by hand with `--match-head-commit`.

## Production, as of 2026-12-13

- `cms.norav.dev/api/health`: 54 migrations of 54, `publishedVersion` 46, published 2026-12-13 20:28 UTC, checksum `bb7ba5a85648`. Version 46 is S30's, written by 0054: `/work`'s case studies `layout: cards` and its demos `layout: tiles`, and the home page's case-study line `linkHref: /work#demos`, which Russian follows. The dry run read 6 changes, the same on the rehearsal and on production, with the same checksum. The backup taken first is `norav-content-2026-12-13-s30.dump`, named apart from S28's, which still waits for the owner. The snapshot PR from `claude/s30-snapshot` brings version 46 to the first paint.
- `cms.norav.dev/api/health`: 53 migrations of 53, `publishedVersion` 45, published 2026-12-13 18:58 UTC, checksum `1bd57bdfd109`. Version 45 is S29's, written by 0053: on the home page, in `en` and `ru`, the demos list soft-deleted, the case-study list's line (`linkLabel`, approved by the owner, and `linkHref: /work`), the claims after the case studies, and `limit: 3` on the roles. The dry run read 130 changes, all on the home page, the same on the rehearsal and on production, with the same checksum. The backup taken first is `norav-content-2026-12-13-s29.dump`, named apart from S28's, which still waits for the owner. The snapshot PR from `claude/s29-snapshot` brings version 45 to the first paint.
- `cms.norav.dev/api/health`: 52 migrations of 52, `publishedVersion` 44, published 2026-12-13 17:50 UTC, checksum `34cd74a4eb72`. Version 44 is S28's, written by 0052: the home page's `case-studies` list gained `layout: cards`, in `en` and `ru`, the dry run's only 2 changes, the same on the rehearsal and on production, with the same checksum. `/work`'s list, under the same anchor, stays rows. No copy changed. The backup taken first, `norav-content-2026-12-13.dump`, is still on the Desktop: the session's move to the Trash was refused, so it waits for the owner. The snapshot PR from `claude/s28-snapshot` brings version 44 to the first paint; until then the home page paints rows and redraws as cards once version 44 arrives.
- `cms.norav.dev/api/health`: 51 migrations of 51, `publishedVersion` 43, published 2026-12-13 16:51 UTC, checksum `4de724dccc7b`. Version 43 is S27's, with no migration: the hero's new `photo` field, filled from its default (`/assets/img/norayr-avetisyan.webp`) in `en` and `ru`, the dry run's only 2 changes. No copy changed. The backup taken first, `norav-content-2026-12-13-s27.dump`, went to the Trash after the check. There was no rehearsal on a copy, since no migration ran and its dry run would have repeated production's.
- `cms.norav.dev/api/health`: 51 migrations of 51, `publishedVersion` 42, published 2026-12-13 14:57 UTC, checksum `7393e19bee85`. Version 42 is S26's, written by 0051: the Lab teaser's row moved from `home` to `site`, between `site_footer` and `terminal_footer`, in each language. No copy changed. The dry run showed 82 lines, all that move, the same on the rehearsal and on production, with the same checksum. The snapshot PR brought it to norav.dev.
- `cms.norav.dev/api/health`: 50 migrations of 50, `publishedVersion` 41, published 2026-12-13 12:48 UTC, checksum `fc45d5bb2f62`. Version 41 is S25's, written by 0050: comp B's three colours in `settings.theme` (accent `#FF6A4D`, secondary `#6FD08C`, background `#0F131E`) and the tokens derived from them, in each language. No copy changed. The dry run showed 78 lines, every one in `settings.theme`, the same on the rehearsal and on production, with the same checksum. The deploy hook still isn't configured, so the palette reached norav.dev with the snapshot PR.
- `cms.norav.dev/api/health`: 49 migrations of 49, `publishedVersion` 40, unchanged. 0049 (S23) soft-deleted every live row of `capabilities`, `proof_detail`, `kit_process`, `kit_cta_banner`, `kit_compare_table` and `kit_tool_stack`. The only live one was `/work/proof`'s hidden `proof_detail`, so the dry run read 0 changes with version 40's checksum `ba8389b47c54…`, on the rehearsal and on production alike, and nothing was released. PR #193 then took the six types out of the registry.
- `cms.norav.dev/api/health`: 48 migrations of 48, `publishedVersion` 40, published 2026-12-12 11:07 UTC, checksum `ba8389b47c54`. Version 40 is S20's, written by 0048: `timeLabel`, `timeAhead`, `timeBehind` and `timeSame` on both contact blocks, in `en` and `ru`, approved by the owner on 2026-12-12 (copy in `.tasks/done/S20-between-pages.md`). The dry run showed those 16 lines, the same on the rehearsal and on production, with the same checksum. After its snapshot deploy (PR #189), `measure:live` read `/` 0.98 s and `/ru/` 1.00 s, median of five runs, first byte 92 ms: within D11's 1.0 s, with `/ru/` on the line.
- Version 39 is S19's, written by 0047, published 2026-12-11 09:11 UTC, checksum `2df4c0c42cc8`: each impact stat's `href` and each experience role's `start` and `end`. No new copy. After its snapshot deploy, `measure:live` read `/` 0.99 s and `/ru/` 0.97 s, first byte 92 and 90 ms.
- `cms.norav.dev/api/health`: 46 migrations applied of 46 in the repo, `publishedVersion` 38, published 2026-12-08 18:12 UTC. Checksum `06c75cf76488`. The site bakes version 38, in English and Russian.
- Version 38 is S16's, written by 0046. `/work/proof`'s case study names `judging-queue`, captioned "How the phone gets its verdict, before and after the queue" and «Как телефон получает вердикт: до очереди и после». `/work/nova-prism`'s names `api-contract`, captioned "The contract the API registers its routes from" and «Контракт, по которому API регистрирует маршруты». The owner approved them, the buttons and what each run says on 2026-12-08. The dry run showed those 8 lines, the same on the rehearsal and on production, with the same checksum.
- Version 37 is S15's, written by 0045: `/work/norav`'s case study names the publish pipeline diagram, captioned "How a publish reaches the page" and «Как публикация попадает на страницу», approved by the owner on 2026-12-08. The dry run showed 8 lines, the same on the rehearsal and on production, with the same checksum: those 4 and, from the new default, an empty `diagramCaption` on `/work/nova-prism`'s and `/work/proof`'s case studies in both languages, which draws nothing.
- Version 36 adds the footer's Lab link, written by 0044: `/lab/` in the same tab, labelled "Lab" in English and Russian, after Writing. The dry run showed those 2 lines, on the rehearsal and on production alike, with UUIDs masked.
- Version 35 is the follow-up's, written by 0043: on `/work/norav`, the home page's LCP is "<1s" and «<1 с», and the outcome says "under a second" and «меньше секунды», where S5's 1.3 s stood. The owner chose it on 2026-11-29. The dry run showed those 4 lines, on the rehearsal and on production alike.
- Version 34 is S12's, written by 0042:
  - a Russian row for every section on a published page, the menu, the experience and Lab entries;
  - a Russian title and description for every page;
  - an experience entry's period moved from its data into its translatable copy.
  English is unchanged: the dry run's 282 lines are all Russian.
- `src/content/published-locales.json` lists the languages served, `["en", "ru"]`. A language listed there is prerendered, switchable (EN/RU in the menu from 640 px, in the footer always) and named in hreflang and the sitemap. `vercel.json` redirects a language that isn't listed, and `routing.test.ts` keeps the two in step.
- Version 33 is S12's, written by 0041:
  - the first post, `/writing/baked-content`, in English;
  - `/writing` published again, with one card;
  - Writing in the footer's page links only (`footerOnly`);
  - a link to the post at the end of `/work/norav`.
  The production dry run matched the rehearsal's 8 lines with UUIDs masked: each change in `en` and in the `ru` fallback.
- Version 32 is S11's, written by 0040: on `/work/norav`, "30+" CMS API routes. Nothing else changed; the dry run showed 2 lines, `en` and the `ru` fallback.
- The Lab teaser has no plate. Its `plate` and `plateCaption` fields are empty in the drafts and the publication.
- 0039 (S10) added `publications.restored_from`. Nothing was published with it. No version has been restored on production; the rehearsal restored 30 over 31 on a copy and put 31 back.
- A restore leaves the drafts as they were. While the live version is a restore, Publish asks and a release's dry run says so: fix the drafts first, or the release puts back what the restore removed.
- Version 31 is S9's, written by 0036–0038:
  - the Lab teaser on `/` and nine catalog rows;
  - on `/work/norav`, "590+" tests, "35+" migrations and no count of block types;
  - no Vue.js in `knowsAbout`;
  - palette B: `#338316`, `#C32C14`, `#010123`.
- Version 30 was the owner's own publish on 2026-11-21: a trailing space in the hero's `sub`.
- Before a release, read every line of the dry run. A theme draft the owner had saved and not published turned up in S9's dry run, and a release publishes every saved draft.
- Version 29 is S6's: `/work/proof` has its story under the widget, `/work/nova-prism` and `/work/norav` are new, and `/` and `/work` list all three. Copy in `.tasks/done/S6-copy.md`, approved by the owner. Media are files under `public/assets/case-studies/`, not library items.
- Version 28 is S5's site, written by migration 0034 and reviewed by the owner: home, `/work`, `/demos/nexusroute`, `/demos/omnigrid`, `/demos/filtergraph`, `/demos/merchforge`, `/work/proof`, `/about`, `/contact`. D5's palette of the time, crimson on near-black. The menu is Work, About, Contact. The live search for "Do not use" claims finds nothing in either locale.
- `/experience` and `/skills` are archived and redirect to `/about`. The four old demo URLs redirect to `/demos/*`, and `/site` to `/`.
- Russian since version 34. Before it, `/ru` redirected to English, and 0034 had deleted the Russian rows of every block it rewrote. The first post has no Russian; `/ru/writing/baked-content` shows the English one with a note, its canonical points at English, and the sitemap lists it once.

## Entry bundle, 2026-12-06, S14

On the build Vercel ships, with version 36:
- JS 318.5 KB raw of 322.5 and 103.3 KB gzip of 104.6: 318,466 and 103,274 bytes on a Mac, so 1,326 bytes of gzip are left there. CI's `size:check` on 5a42d52, the commit that merged: 103,425 bytes, so 1,175 are left. CI's gzip reads 151 bytes more than the Mac's, and `size:check` now prints the bytes left: read CI's line. The first push had the drawing, `Enhance` and its schedule in the entry, 104,544 bytes on a Mac, and CI read it past 104,600. The drawing became a lazy component (`HeroSection.tsx`), and `chunks:check` keeps `src/components/sections/hero/` off the first page.
- CSS 102.6 KB raw and 15.4 KB gzip of 17, with 1,588 bytes of gzip left on CI;
- content unchanged: 54.9 KB raw and 18.7 KB gzip in English, 70.4 and 22.7 in Russian.

New lazy chunks, gzip: `SystemsStack-*.js`, the hero's drawing with `Enhance` and its schedule, 1.8 KB under "any other" (3,916 bytes raw, 1,775 gzip), fetched as the page hydrates at every width; `motion-systems-stack-*.js`, the hero's motion, 1.2 KB of the motion budget's 3 (2,387 bytes raw, 1,205 gzip), fetched from 1024 px only; a 221-byte `useReducedMotion-*.js` they share; and a 153-byte `index-*.js` holding the motion tokens. The rest of S13's table below is unchanged.

## Entry bundle, 2026-12-05, S13

Measured on the build Vercel ships: `VITE_CMS_URL=https://cms.norav.dev npm run build`. With the CMS's address the entry keeps `ContentProvider`'s idle check for a newer publish, about 2.1 KB raw that a build without it drops as dead code. CI builds that way since S13, and `size:check` refuses a build without it. Before S13, CI measured the smaller build, so production sat at 324.4 KB raw while CI passed it under 323.

On Node 26, with version 36:
- JS 317.8 KB raw of 322.5, 103.0 KB gzip of 104.6. The limit is this plus 1.5 KB gzip, room for S14's scheduling half;
- CSS 99.3 KB raw and 14.8 KB gzip;
- content 54.9 KB raw and 18.7 KB gzip in English, 70.4 and 22.7 in Russian, of 76 and 25.

The `projects` and `terminal` strings left the entry: they load with the sections that read them (`src/i18n/lazy-namespaces.ts`), 1.0 to 2.8 KB gzip each. The Russian strings chunk every Russian page preloads went from 10.5 KB raw to 1.1 KB raw (0.6 KB gzip).

**Lazy chunks**, gzip, checked by `npm run chunks:check` from the chunk graph the build writes to `node_modules/.cache/chunks.json`. A chunk falls under the first rule it matches, by the module it was split for or a library it holds:

| Budget | Limit | Largest on 2026-12-05 |
| --- | --- | --- |
| motion (split from `src/motion/`, named `motion-*.js`) | 3 KB | none yet (S14) |
| diagrams (`src/diagrams/`, `diagrams-*.js`) | 12 KB | none yet (S15) |
| gl (`src/gl/`, `gl-*.js`) | 8 KB | none yet (S17) |
| Russian strings (`src/i18n/russian.ts`) | 1.5 KB | 0.6 KB |
| OmniGrid widget | 57 KB | 56.3 KB |
| Leaflet | 46 KB | 44.8 KB |
| framer-motion | 45 KB | 43.6 KB |
| any other | 40 KB | 12.0 KB, `EcommerceWidget` |

OmniGrid, Leaflet and framer-motion are older than the budgets and past 40 KB, each loaded by one demo alone, so they're held where they were. The same check fails if the entry reaches a module that belongs in a lazy chunk: `src/diagrams/`, `src/gl/`, `src/motion/lazy/`, the `projects` and `terminal` strings, framer-motion, Leaflet or canvas-confetti.

## Entry bundle, 2026-11-28, S12

The baked snapshot is its own chunk per language, `snapshot.<locale>-<hash>.js`. Each page preloads its own language's chunk beside the entry, and `size:check` budgets it as `content`, for `/` and for `/ru`. A publish moves the content budget, not the code's.

On Node 20, with version 34:
- JS 322.0 KB raw of 323, 105.0 KB gzip of 106;
- CSS 100.2 KB raw and 15.0 KB gzip;
- content 54.8 KB raw and 18.7 KB gzip in English, 70.2 and 22.7 in Russian, of 76 and 25. Cyrillic is two bytes a letter.

Before S12 the snapshot sat in the entry: 362.7 KB raw and 118.2 KB gzip with version 32.

## Baseline, 2026-12-17, Milestone 4 closed

Lighthouse 13.8.0 through `@lhci/cli` 0.17.0, mobile preset, median of 3, on CI's runner: the run on fc3dcb8, the code #279 merged as f809aa6. S23's numbers are from "Baseline, 2026-12-13, Milestone 3 closed", taken locally with Lighthouse 13.6, so they show direction, not a like-for-like gap.

| Page | S23 perf | LCP | CLS | Transfer | M4 perf | A11y | BP | SEO | LCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | 100 | 0.78 s | 0.004 | 297 KB | 100 | 100 | 100 | 100 | 0.83 s | 0.000 | 419 KB |
| `/ru/` | 100 | 0.79 s | 0.000 | 330 KB | 100 | 100 | 100 | 100 | 0.83 s | 0.001 | 485 KB |
| `/work/norav` | 100 | 0.78 s | 0.000 | 330 KB | 100 | 100 | 100 | 100 | 0.81 s | 0.000 | 661 KB |
| `/about` | 96 | 2.85 s | 0.000 | 323 KB | 100 | 100 | 100 | 100 | 0.82 s | 0.000 | 326 KB |

The pages weigh more because of the portrait and the case studies' screenshots, all of them below the text that paints first.

- **Live, `measure:live`**, median of 5, two runs on 2026-12-17 after #279's deploy: `/` 1.04 and 1.02 s, `/ru/` 1.05 and 1.04 s, first byte 91 to 103 ms. Milestone 3 closed at 0.99 and 1.00 s. Both pages are now just past D11's 1.0 s line. Speed step 2 (`.tasks/done/speed-step-2.md`) showed that only a page under about 14.6 KB would paint earlier, and the owner chose to keep the page as it is.
- **Entry**, `size:check` on a Mac:
  - JS: 320.9 KB raw, 104.6 KB gzip of 104.8, with 219 bytes left. S23 was 317.1 and 103.1 of 104.6.
  - CSS: 105.6 KB raw, 17.3 KB gzip of 17.5, with 194 bytes left. S23 was 110.2 and 16.4 of 17.
  - Content shell: 12.5 KB gzip in English and 14.6 in Russian, each of 17.
- **Lazy chunks**, `chunks:check`: 83, each within its budget (S23 had 57). The largest are OmniGrid's 56.1 KB of 57, Leaflet's 44.8 of 46, framer-motion's 43.6 of 45, then `EcommerceWidget` at 11.1 of 40.
- **Sweep**, `motion:check --widths 320` on the 14 prerendered Russian routes and `/ru/lab/`, reduced motion off and on, 30 views:
  - Nothing scrolls sideways, no label leaves its box, and nothing moves after the first read.
  - Every view's console holds the local CMS on port 3300, which wasn't running. `/ru/lab/` also shows a 404, because `site-built` has none of `vercel.json`'s rewrites.
  - The largest shifts are Russian paragraphs taking a line more in the fallback face before Sofia lands: 0.015 on `/ru/work/yerevan-hood`, 0.013 on `/ru/writing/baked-content`, and nothing else over 0.001.

## Baseline, 2026-12-14, S31

Before: `main` at 9254a87 with version 46, built in a scratch copy. After: the branch's build, the build Vercel ships. No migration, so both snapshots are version 46.

- **Entry**, `size:check` on a Mac:
  - JS 103.6 KB gzip: 1,014 bytes left before and after.
  - CSS 109.3 KB, 16.5 KB gzip, 473 left before; 97.3 KB, 15.7 KB gzip, 1,257 left after, from the glows, gradients, blurs and window dots the demos lost.
  - Content: 6,073 left, unchanged.
- **Lazy chunks**, `chunks:check`: 57 before and after, all within budget; OmniGrid's 56.1 KB gzip of 57.0 before, 56.0 after. Raw/gzip, before then after:

  | Chunk | Before | After |
  | --- | --- | --- |
  | `CaseStudy` | 8,698/3,447 | 8,140/3,414 |
  | `CaseStudyDetail` | 2,035/922 | 1,430/715 |
  | blueprints `proof`, `merch`, `logistics`, `ecommerce`, `omnigrid` | 1,302, 1,346, 942, 1,417, 1,443 gzip | 1,307, 1,371, 935, 1,449, 1,366 gzip |
  | `ProofWidget` | 9,994/3,016 | 9,133/2,843 |
  | `AIMerchWidget` | 10,409/3,329 | 10,082/3,253 |
  | `LogisticsWidget` | 4,190/1,679 | 3,964/1,578 |
  | `EcommerceWidget` | 38,448/11,243 | 35,131/11,084 |
  | `OmniGridWidget` | 198,330/56,173 | 197,744/55,993 |
- **Blueprints against widgets**, each widget's chunk held back and then live, 17 widths from 320 to 1920 px, both languages: 170 readings, 0 differ; after the chip grid and the metric cells, Proof, MerchForge and NexusRoute again, 102 readings, 0 differ.
- **Each demo stage in the fallback faces against Sofia** (every `.woff2` refused, then loaded), the same 170 views: before the fixes, 4 differ; after, 2, the Russian description above the stage on `/ru/work/proof` at 375 px and `/ru/demos/filtergraph` at 412, which take a line more in the fallback, as on `main`.
- **Lighthouse 13, mobile, median of 3, local,** `cms.norav.dev` blocked, before then after. Performance was 100 on all but `/demos/nexusroute` before and after (93, then 91); accessibility 100 throughout after, where `/demos/filtergraph` read 93 before.

  | Page | LCP before | LCP after | LCP element after |
  | --- | --- | --- | --- |
  | `/work/norav` | 775 ms | 775 ms | the context part's text |
  | `/work/proof` | 753 ms | 776 ms | the demo frame's description |
  | `/work/nova-prism` | 774 ms | 775 ms | the context part's text |
  | `/demos/nexusroute` | 3,162 ms | 3,484 ms | the map's picture, as before |
  | `/demos/filtergraph` | 774 ms | 775 ms | the demo frame's description |

  CLS is 0.0001 on all five, before and after; with the chips in a wrapping row it had read 0.0142 on `/work/proof`. NexusRoute's runs spread from 3,013 to 3,308 ms before and 2,705 to 3,484 after; observed, its LCP and FCP are 47 to 64 ms in both, the picture asked for at 8 to 24 ms. The simulation reads about 3.5 s when the widget's chunk, with Leaflet, starts before the picture paints, and that is the difference, not the page.
- **`motion:check`**, plain and with `--hold-ms 3000 --hold Widget-`, both 112 of 112 with no failure:
  - Paths: the three case studies and the four demo pages, in English and Russian.
  - Widths: 1440, 1024, 375 and 320 px, with reduced motion off and on.
  - Every shift is under 0.001 but three, all a Russian lead paragraph taking a line more in the fallback face before Sofia lands: `/ru/work/proof` 0.015 at 375 px (the same on `main`), and `/ru/work/norav` 0.011 at 1024 and 0.007 at 1440.
- **`motion:check --hold sofia --hold-ms 3000`** at 360, 375, 390, 412 and 640 px on Proof, MerchForge and NexusRoute in both languages: 60 of 60, every shift under 0.001 but `/ru/work/proof`'s at 375 px, the same paragraph.

## Baseline, 2026-12-13, S30

Before: `main` at 9396b65 with version 45. After: the branch's build, the build Vercel ships, and for Lighthouse and `motion:check` a build with 0054's effect applied to both snapshots.

- **Entry**, `size:check` on a Mac:
  - JS 103.6 KB gzip: 881 bytes left before, 1,011 after, and 1,014 with version 46 baked.
  - CSS 16.5 KB gzip: 435 left before, 473 after.
  - Content: 6,085 left before, 6,073 with version 46.
  - On CI expect about 120 and 20 bytes less.
- **Lazy chunks**, `chunks:check`: 55 before, 57 after, all within budget. Raw/gzip, before then after:

  | Chunk | Before | After |
  | --- | --- | --- |
  | `WorkIndex` | 9,496/3,516 | 7,070/2,597, plus `WorkCards` 5,534/2,366 with the cards and tiles |
  | `AboutHero` | 3,860/1,538 | 3,382/1,433 |
  | `ExperienceTimeline` | 5,030/1,873 | 4,489/1,705 |
  | `Stack` | 2,441/1,057 | 2,012/962 |
  | `Faq` | 1,052/543 | 700/412 |
  | the kit's `writing`, `KitFrame` and `KitFrame.css` | 2,832/1,288, 253/216 and 4,012/1,251 | gone, `Writing` 2,698/1,451 |
- **Lighthouse 13, mobile, median of 3, local,** `cms.norav.dev` blocked, before then after. Performance was 100, 96, 92, 100 and 100 before, and is 100 on all five after; accessibility is 100 throughout.

  | Page | LCP before | LCP after | LCP element after |
  | --- | --- | --- | --- |
  | `/work` | 775 ms | 776 ms | the first card's description |
  | `/about` | 2,856 ms | 753 ms | the intro (before: the photo) |
  | `/ru/about` | 3,304 ms | 788 ms | the intro (before: the photo) |
  | `/contact` | 771 ms | 752 ms | the field's paragraph |
  | `/writing` | 902 ms | 752 ms | the first post's excerpt |

  CLS is 0.0001 on all five after; it was 0.0001, and 0.0007 on `/writing`, before. Lighthouse CI's `/about` limit went from 3,150 to 900 ms, and CI passed under it.
- **On norav.dev before,** the same settings: `/work` 948 ms, `/about` 1,262, `/ru/about` 1,862, `/contact` 987, `/writing` 951.
- **`motion:check`**, plain and with `--hold-ms 3000`, both 100 of 100 with no failure:
  - Paths: `/`, `/ru/`, `/work`, `/ru/work`, `/about`, `/ru/about`, `/contact`, `/ru/contact`, `/writing` and `/ru/writing`.
  - Widths: 1440, 1024, 768, 375 and 320 px, with reduced motion off and on.
  - Every shift is under 0.001, except four:
    - `/work` reads 0.003 at 375 px.
    - `/writing` reads 0.03 at 320 px, where the post's title wraps at another word in the fallback face. It is the same string as S25's `/writing/baked-content` row in `DESIGN_SYSTEM.md`.
    - `/ru/about` reads 0.004 to 0.012 at 1024, 768 and 320 px, where the intro's Russian paragraph takes a third line in the fallback face.
    - `/ru/contact` reads 0.05 at 1024 px, the same on `main`. Fixed on 2026-12-18 (`.tasks/done/contact-footer-shift.md`).
- **`measure:live`** after the deploy read `/` 1.00 s then 0.99 s and `/ru/` 1.04 s then 1.00 s, against S29's 1.00 and 1.00, and 1.05 and 1.00; S30 left the home page's first screen unchanged.

## Baseline, 2026-12-13, S29

Before: `main` at 45a5de6 with version 44. After: the branch's build, the build Vercel ships, and for Lighthouse and `motion:check` a build with 0053's effect applied to both snapshots.

- **Entry**, `size:check` on a Mac: JS 103.7 KB gzip, 933 bytes left before and 872 after (the registry's new fields and help); CSS 16.6 KB gzip, 578 left before and 435 after; content 6,067 left both times. On CI expect about 120 and 20 bytes less.
- **Lazy chunks**, `chunks:check`: 55 within budget. Raw and gzip, before then after: `ExperienceTimeline` 3,989/1,612 to 5,030/1,905, `ImpactStrip` 1,850/882 to 1,500/765, `ContactCTA` 4,410/1,935 to 4,059/1,909, and a new `ArrowLink` chunk of 576/404.
- **Lighthouse 13, mobile, median of 3, local,** `cms.norav.dev` blocked: `/` 753 ms before and 778 after, `/ru/` 790 and 787, `/contact` 773 and 771; CLS 0, 0.006 and 0 both times; performance and accessibility 100. The LCP is the hero's, above everything S29 changed.
- **`motion:check`** on `/`, `/ru/`, `/contact` and `/ru/contact` at 1440, 1024, 375 and 320 px, plain and reduced: 32 views plain and 32 with `--hold-ms 3000`, no failure, the shifts `main`'s (0.0006 at most).
- **The clock's box**, measured in Chrome with the time zone overridden to −3:30, −8 and +5:30, at nine widths from 320 to 1440 px in both languages: 62 of 62 fit the two lines reserved.
- **`measure:live`** after the deploy read `/` 1.00 s twice and `/ru/` 1.05 s then 1.00 s, just past the 1,000 ms line, against S28's 0.99 and 0.99; S29 left the first screen unchanged, and the inlined stylesheet grew 143 B gzip.

## Baseline, 2026-12-13, S28

Before: `main` at a244c71 with version 43. After: this branch's build with version 43, the build Vercel ships, and for Lighthouse a build with 0052's setting in both snapshots.

- **Entry**, `size:check` on a Mac: JS 103.7 KB gzip, 895 bytes left before and 925 after; CSS 16.2 KB gzip (769 left) before, 108.7 KB raw and 16.4 KB gzip (578 left) after, the cards' four rules about 190; content unchanged, 6,078 left. On CI expect about 120 and 20 bytes less.
- **Lazy chunks**, `chunks:check`: 55 before, 54 after, each within its budget. `WorkIndex` 6,067 B raw and 2,556 gzip before, 9,497 and 3,538 after; `CaseStudy` 13,815 and 5,479 before, 8,698 and 3,446 after, since `Drawing`, the layout and the specs now sit in a chunk both share (`registry`, 12,070 and 4,415).
- **Lighthouse 13, mobile, median of 3, local,** `cms.norav.dev` blocked: `/` 0.78 s (778, 780, 784) before and 0.78 s (779, 780, 781) after; `/ru/` 0.79 s (791, 792, 797) before and 0.79 s (753, 790, 790) after; CLS 0.0001 and 0.0058 both times; performance 100. 308 and 376 KB before, 406 and 474 after: the two card screenshots, 43 and 53 KB, are fetched though lazy, within Chrome's lazy-load distance.
- **`motion:check`** on `/` and `/ru/` at 1440, 1024, 375 and 320 px with the cards, plain and reduced: plain 16 views, `--hold-ms 3000` 16, no failure, 0.0006 at most. The two screenshots held 6 s at 375 px: no box moved when they arrived.
- **Live after, `measure:live`,** median of 5, after #207's deploy and version 44's release: `/` 0.99 s and `/ru/` 0.99 s, first byte 93 and 95 ms, within D11's 1.0 s (after S27: 0.99 and 0.97).

## Baseline, 2026-12-13, S27

Before: `main` at cdec3bd with version 42. After: this branch's build with version 42, the build Vercel ships.

- **Entry**, `size:check` on a Mac: JS 103.5 KB gzip (1,122 bytes left) before, 318.4 KB raw and 103.7 KB gzip (900 left) after; CSS 16.8 KB gzip (237 left) before, 107.8 KB raw and 16.2 KB gzip (769 left) after; content unchanged, 18.9 KB gzip (6,082 left). CI read 1,004 and 217 bytes left on `main`, so it reads about 120 and 20 bytes less than a Mac. The hero's CSS cost about 85 bytes; keeping `.tasks/` and `docs/` out of Tailwind's scan freed 637.
- **Lazy chunks**, `chunks:check`: 55, each within its budget; the hero's drawing and its motion chunk are gone.
- **Lighthouse 13, mobile, median of 3, `site-built`,** `cms.norav.dev` blocked: `/` 0.78 s (777, 779, 783) before and 0.78 s (752, 779, 780) after; `/ru/` 0.79 s (788, 789, 790) before and 0.80 s (787, 795, 798) after; CLS 0 before, 0 and 0.004 after; performance 100. The LCP element is the line of proof under the H1 before and after (371 × 195 at 412 px before, 371 × 144 after). Desktop preset, after: `/` 0.60 s and `/ru/` 0.69 s, CLS 0, the portrait as the LCP (675 × 986).
- **Live before,** the same runs on norav.dev: `/` 0.98 s (978, 984, 1003), `/ru/` 1.00 s (953, 996, 1013).
- **Live after, `measure:live`,** median of 5, after #205's deploy: `/` 0.99 s and `/ru/` 0.97 s, first byte 93 and 92 ms. Within D11's 1.0 s, where S26 left them (1.00 and 0.99).
- **`motion:check`** on `/` and `/ru/` at 1440, 1024, 375 and 320 px, plain and reduced: plain 16 views, `--hold-ms 3000` 16, the portrait held 3 s 16, no failure. With the portrait held, the LCP waits for it at 1440 and 1024 px (about 3,030 ms) and stays the paragraph at 375 and 320 (32 to 48 ms). With the Sofia faces held 3 s, at 412 px too: 20 views, no failure; when the faces land `/ru/` at 412 px moves 0.0068 (0.0074 reduced), where the Russian paragraph wraps to five lines in Sofia Sans and six in its fallback, which is 2.7 % wider for this text. Everything else moves 0.0006 at most.
- **`motion:check` plain on the other 24 routes,** after the stylesheet lost the notes' classes: 192 views, no failure. The largest moves are the ones S25 recorded when the faces land: the post at 320 and 375 px (0.023, 0.015, the same in Russian), `/ru/work/proof` at 375 (0.016), `/about` at 1024 (0.010).

## Baseline, 2026-12-13, S26

Before: `main` at da92ed6 with version 41. After: the snapshot PR's build with version 42, the build Vercel ships.

- **Entry**, `size:check`: JS 103.2 KB gzip (1,412 bytes left) before, 318.0 KB raw and 103.5 KB gzip of 104.6 (1,122 left) after; CSS 16.3 KB gzip (704 left) before, 113.0 KB raw and 16.8 KB gzip of 17 (237 left) after; content 18.9 KB gzip (6,082 left). The page grid, the footer's subgrid and the Lab card took the CSS; the Lab's page form and its `.lab-*` rules are still in it (G4).
- **Lazy chunks**, `chunks:check`: 57, each within its budget, as before.
- **Left edges**, `site-built`: the nav's logo and the sections' first line start at x = 320, 72, 51, 20 and 20 at 1920, 1440, 1024, 375 and 320 px. Before, the logo was at 400 and the sections at 320 at 1920 px, and 152 against 80 at 1440.
- **The footer** with the Lab card: 464 px tall at 1440 px in English, 1,197 at 375 in Russian (412 and 842 before, without it). The home page lost its 1,035 px Lab section.
- **`motion:check`**, every route in both languages at 320, 375, 1024 and 1440 px, plain and reduced: plain 208 views, `--hold-ms 3000` 208, `--hold sofia --hold-ms 3000` 208, no failure. With the faces held at 412 px, on version 42's build: 52 views, no failure. When the faces land, 50 move by at most 0.0007, and `/ru/demos/filtergraph/` moves 0.0189 where its demo frame wraps at another word, as in S25.
- **Live, `measure:live`**, median of 5, after #202's deploy: `/` 1.00 s and `/ru/` 0.99 s, first byte 93 and 90 ms, the same as after S25's. The script flags `/` as past 1.00 s, by less than the rounding. Still on D11's 1.0 s line.

## Baseline, 2026-12-13, S25

Lighthouse 13.6.0 through `@lhci/cli` 0.16.0 in CI (GitHub's Ubuntu runner), mobile preset, median of 3, `cms.norav.dev` blocked, on the build Vercel ships. Before: `main` at 5eb2ff3, Inter and Inter Tight. After: PR #200's last commit, 48cf592, the Sofia faces with version 40's colours.

| Page | Before perf | LCP | CLS | Transfer | After perf | A11y | BP | SEO | LCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | 99 | 0.80 s | 0.004 | 297 KB | 100 | 100 | 100 | 100 | 0.81 s | 0.000 | 299 KB |
| `/ru/` | 100 | 0.83 s | 0.000 | 330 KB | 100 | 100 | 100 | 100 | 0.81 s | 0.000 | 367 KB |
| `/work/norav` | 100 | 0.76 s | 0.000 | 330 KB | 100 | 100 | 100 | 100 | 0.80 s | 0.000 | 332 KB |
| `/about` | 96 | 2.86 s | 0.000 | 323 KB | 96 | 100 | 100 | 100 | 2.85 s | 0.000 | 325 KB |
| `/work/proof` | 100 | 0.76 s | 0.000 | 324 KB | 100 | 100 | 100 | 100 | 0.75 s | 0.000 | 326 KB |

- **Russian pages weigh 37 KB more:** the variable Sofia files hold every weight, 25.3 KB and 25.6 KB of Cyrillic, against Inter's static Cyrillic weights. English pages fetch four font files, 123 KB, against 120 KB for Inter's five.
- **Entry**, `size:check` with version 41: JS 317.2 KB raw and 103.2 KB gzip of 104.6 (1,412 bytes left); CSS 110.6 KB raw and 16.3 KB gzip of 17 (704 bytes left; 16,475 bytes gzip and 525 left before S25); content 18.9 KB gzip in English and 23.0 in Russian.
- **Lazy chunks**, `chunks:check`: 57, each within its budget.
- **Font swap**, `motion:check --hold sofia --hold-ms 3000`, every route at 320, 375 and 412 px, plain and reduced: 156 views, no failure. Twelve move by one paragraph or heading that wraps at another word, at most 0.023, on `/writing/baked-content`, `/ru/writing/baked-content`, `/ru/work/proof` and `/ru/demos/filtergraph`.
- **Live, `measure:live`**: median of 5, after #200's deploy (`index-C-ijYRUr.js`, Sofia faces with version 40's colours): `/` 1.00 s and `/ru/` 0.99 s, first byte 93 and 91 ms. Milestone 3 closed at 0.99 and 1.00 s. Still on D11's 1.0 s line.

## Baseline, 2026-12-13, Milestone 3 closed

Lighthouse 13.6.0 through `@lhci/cli` 0.16.0, mobile preset, median of 3, `cms.norav.dev` blocked, on the build Vercel ships from `main` at aec3838 (both S23 PRs), served the way `site-built` serves it. S13's "after" is from "Baseline, 2026-12-05, S13".

| Page | S13 perf | LCP | CLS | Transfer | S23 perf | A11y | BP | SEO | LCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | 100 | 0.90 s | 0.004 | 282 KB | 100 | 100 | 100 | 100 | 0.78 s | 0.004 | 297 KB |
| `/ru/` | 100 | 0.90 s | 0.000 | 315 KB | 100 | 100 | 100 | 100 | 0.79 s | 0.000 | 330 KB |
| `/work/norav` | 100 | 0.90 s | 0.000 | 323 KB | 100 | 100 | 100 | 100 | 0.78 s | 0.000 | 330 KB |
| `/about` | 96 | 2.86 s | 0.000 | 324 KB | 96 | 100 | 100 | 100 | 2.85 s | 0.000 | 323 KB |
| `/work/proof` | (not measured until S22) | | | | 100 | 100 | 100 | 100 | 0.78 s | 0.000 | 323 KB |

- **Live, `measure:live`**, median of 5: after #192's deploy, `/` 1.00 s and `/ru/` 0.99 s; after #193's (`index-B4bOYywP.js`, the same file as the local build), `/` 0.99 s and `/ru/` 1.02 s, then 0.99 and 1.00 s on a second run, first byte 91–92 ms. S13 read 0.94 and 0.94 s after its merge. The live median still sits on D11's 1.0 s line.
- **Entry**, `size:check`: JS 317.1 KB raw and 103.1 KB gzip of 104.6 (S13: 317.8 and 103.0); CSS 110.2 KB raw and 16.4 KB gzip of 17 (S13: 99.3 and 14.8, the growth being the stylesheet now inlined in the head of text-first pages, PR #171, and Milestone 3's styles); content 18.9 KB gzip in English and 23.0 in Russian (S13: 18.7 and 22.7).
- **Lazy chunks**, `chunks:check`: 57, each within its budget. The largest are OmniGrid's 56.1 KB of 57, Leaflet's 44.8 of 46, framer-motion's 43.6 of 45, then `EcommerceWidget` at 11.2 of 40. Milestone 3's own chunks: motion 1.3 KB of 3, diagrams 1.7 of 12, gl 5.1 of 8. S13 had none of those three.

## Baseline, 2026-12-12, demo pages

S22, PR #191. Lighthouse 13 through `@lhci/cli` 0.16, mobile preset, median of 3, `cms.norav.dev` blocked. "Before" is `main` at 5331258, on `site-built` and live; "after" is the PR's head on `site-built`.

| Page | Before perf | LCP | CLS | Live perf | LCP | After perf | LCP | CLS | LCP element after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/work/proof` | 92 | 3.34 s | 0 | 97 | 2.48 s | 100 | 0.78 s | 0 | the frame's description |
| `/demos/nexusroute` | 90 | 3.65 s | 0.011 | 97 | 2.56 s | 82 | 5.01 s | 0.018 | a map tile |
| `/demos/omnigrid` | 81 | 3.76 s | 0.176 | 92 | 1.32 s | 100 | 0.77 s | 0 | the frame's description |
| `/demos/filtergraph` | 90 | 3.61 s | 0 | 100 | 0.97 s | 100 | 0.75 s | 0 | the frame's description |
| `/demos/merchforge` | 92 | 3.34 s | 0.003 | 99 | 1.96 s | 100 | 0.77 s | 0.020 | the frame's description |

- NexusRoute's map now sits in the mobile first screen, so a tile is the LCP and reads the whole chain of code before it; the tiles arrive sooner than before. See RETRO, 2026-12-12, "Moving a picture into the first screen makes it the LCP".
- **CI's figures for `/work/proof`**, five attempts of three runs on PR #191's head (run 49017911873, attempts 1 to 5): 803, 817, 756, 758, 807 ms, median 803 ms, limit 900 ms (the median plus 10%, rounded up to 50 ms, as in S13), under the prompt's 1.5 s. The other routes read within their limits in every attempt.
- **After the merge**, 6e0783d deployed, Lighthouse 13 mobile preset, median of 3, on norav.dev: `/work/proof` 100 with LCP 0.97 s (97 and 2.48 s before), `/demos/omnigrid` 100 with 0.98 s and CLS 0 (92, 1.32 s and 0.176 before), `/demos/merchforge` 100 with 0.98 s (99 and 1.96 s), `/demos/filtergraph` 100 with 0.97 s (unchanged), `/demos/nexusroute` 86 with 4.17 s (97 and 2.56 s), its LCP now a map tile. CLS 0 on every page live; the 0.018–0.020 seen at 412 px locally didn't show. `measure:live`: `/` 0.99 s and `/ru/` 0.99 s, first byte 93 and 92 ms. From the comment on PR #191.

## Baseline, 2026-12-08, home LCP

PR #171 puts the entry's stylesheet in the head of every page whose first screen is text, and keeps it linked on `/about` and `/ru/about`, whose first screen is the photo. Lighthouse 13.6.0 through `@lhci/cli` 0.16.0, mobile preset, median of 5, Chrome 158, `cms.norav.dev` blocked. "main" is 95bc9f0 and "PR" is 5ebf4e9, both built with `VITE_CMS_URL=https://cms.norav.dev` and served by `vite preview` on this Mac. `/about` is the figure from four interleaved rounds on one server; the same file read 3.00 s in a plain five-run set on another server.

| Page | Build | Perf | A11y | BP | SEO | LCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | main | 100 | 100 | 100 | 100 | 0.90 s | 0.004 | 279 KB |
| `/` | PR | 100 | 100 | 100 | 100 | 0.78 s | 0.004 | 279 KB |
| `/ru/` | main | 100 | 100 | 100 | 100 | 0.90 s | 0.000 | 313 KB |
| `/ru/` | PR | 100 | 100 | 100 | 100 | 0.79 s | 0.000 | 313 KB |
| `/work/norav` | main | 100 | 100 | 100 | 100 | 0.90 s | 0.000 | 317 KB |
| `/work/norav` | PR | 100 | 100 | 100 | 100 | 0.77 s | 0.000 | 317 KB |
| `/about` | main and PR, one file | 96 | 100 | 100 | 100 | 2.85 s | 0.000 | 317 KB |

- **CI's own figures**, five attempts of three runs each on PR #171's head, 46f2351 (run 47909665839, attempts 2 to 6). Each figure is the run LHCI asserts on, the one closest to the median FCP and TTI; the median of each attempt's LCPs gives the same limits.

  | Page | LCP, each attempt's median run | Median | Limit | Perf | CLS |
  | --- | --- | --- | --- | --- | --- |
  | `/` | 795, 755, 806, 818, 761 ms | 795 ms | 900 ms | 96–100 | 0.022 |
  | `/ru/` | 814, 757, 813, 825, 757 ms | 813 ms | 900 ms | 98 | 0.090 |
  | `/work/norav` | 788, 813, 792, 755, 757 ms | 788 ms | 900 ms | 100 | 0.001 |
  | `/about` | 2854, 2908, 2856, 2909, 2858 ms | 2858 ms | 3150 ms | 95–96 | 0.006 |

  The limit is the median plus 10%, rounded up to 50 ms, as in S13. The worst attempt sits at 0.92 of its limit, as in S13, but the text pages' attempts now fall in two groups, about 757 and 790–825 ms, where S13's lay within 1%: the margin above the worst is about the spread between attempts, not four to ten times it. The first run of `/` in each attempt is the slowest, 899–1442 ms, and was never the run asserted on.
- Attempt 1's artifact dropped out of the API's list once the run was rerun, so the five are attempts 2 to 6, each downloaded as soon as it finished.
- **After the merge**, 1701bdf. CI on the merged head, 06683e9, passed: `/` 830 ms, `/ru/` 759 and `/work/norav` 818 against 900, `/about` 2900 against 3150. `npm run measure:live` on production, two reads of five runs, first byte 86–89 ms: `/` 1.01 and 0.97 s, `/ru/` 0.99 and 0.99 s, against the audit's 1.06 and 1.03 s, and 1.05 and 0.97 s. Live, `/` moved about 0.05 s where the local runs moved 0.12 s. From the comment on PR #171.

## Baseline, 2026-12-06, S14

Lighthouse 13.6.0 through `@lhci/cli` 0.16.0, median of 3, on `site-built` serving the Vercel-like build with `cms.norav.dev` blocked. "main" is 4d2cb18, built the same way; "S14" is this session's branch at db61244; 02eb84d after it changed only the motion chunk, which loads after `load`, and `motion:check` read the same on it.

| Page | Preset | Build | Perf | A11y | BP | SEO | LCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | mobile | main | 100 | 100 | 100 | 100 | 0.90 s | 0.004 | 282 KB |
| `/` | mobile | S14 | 100 | 100 | 100 | 100 | 0.90 s | 0.004 | 285 KB |
| `/ru/` | mobile | main | 100 | 100 | 100 | 100 | 0.90 s | 0.000 | 315 KB |
| `/ru/` | mobile | S14 | 100 | 100 | 100 | 100 | 0.90 s | 0.000 | 319 KB |
| `/` | desktop | main | 100 | 100 | 100 | 100 | 0.24 s | 0.000 | 282 KB |
| `/` | desktop | S14 | 100 | 100 | 100 | 100 | 0.24 s | 0.000 | 286 KB |
| `/ru/` | desktop | main | 100 | 100 | 100 | 100 | 0.24 s | 0.004 | 315 KB |
| `/ru/` | desktop | S14 | 100 | 100 | 100 | 100 | 0.24 s | 0.002 | 320 KB |

With the drawing a lazy component, the fix for CI's first run on PR #170, each row read the same LCP, CLS and scores. Transfer grew by 1–2 KB, the drawing's chunk: 286 and 321 KB on mobile, 288 and 322 KB on desktop.

- **`npm run measure:live` after the merge**, 2026-12-06, on merge commit 95bc9f0, deployed as `index-bRWVY0qp.js`: `/` 0.98 s and `/ru/` 0.95 s, median of 5, first byte 85 and 87 ms. S13 read 0.94 s on both. Three more runs on `/` read 0.94, 1.03 and 1.06 s: in two of them the drawing's chunk started after the observed LCP, and in the third beside the seven lazy section chunks `/` fetched before S14, so the live spread is wider than S14's change. From the comment on PR #170.
- **The LCP element** is the thesis on `/` at every width, and on `/ru/` from 1024 px. On a phone-width `/ru/` it's the subtitle `p.mt-8`, on `main` too. Both are text in the prerender, so the paint time is the same.
- **`npm run motion:check`**, on both pages at 1440, 1024, 375 and 320 px, reduced motion off and on, plain and with the motion chunk held 3 s: every line ok, an empty console, nothing on the first screen moves between the two reads. The font-swap shifts match `main`'s to the digit on phones: `/` 0.0179 at 375 px and none at 320; `/ru/` 0.0398 at 375 and 0.0248 at 320. At 1440 `/ru/` reads 0.0019, against `main`'s 0.0027. No chunk is fetched below 1024 px, and with the hold, one is still on its way at the first read from 1024 px up.

## Baseline, 2026-12-05, S13

Lighthouse 13.6.0 through `@lhci/cli` 0.16.0, mobile preset, median of 3. Local is `site-built` serving the Vercel-like build with `cms.norav.dev` blocked; live is from Yerevan, version 36. "Before" is `main` at b63f9b0; "after" is this session's branch.

| Page | Where | Perf | A11y | BP | SEO | LCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | local, before | 100 | 100 | 100 | 100 | 0.90 s | 0.004 | 285 KB |
| `/` | local, after | 100 | 100 | 100 | 100 | 0.90 s | 0.004 | 282 KB |
| `/ru/` | local, before | 100 | 100 | 100 | 100 | 0.90 s | 0.000 | 322 KB |
| `/ru/` | local, after | 100 | 100 | 100 | 100 | 0.90 s | 0.000 | 315 KB |
| `/work/norav` | local, before | 100 | 100 | 100 | 100 | 0.90 s | 0.000 | 324 KB |
| `/work/norav` | local, after | 100 | 100 | 100 | 100 | 0.90 s | 0.000 | 323 KB |
| `/about` | local, before | 95 | 100 | 100 | 100 | 3.00 s | 0.000 | 327 KB |
| `/about` | local, after | 96 | 100 | 100 | 100 | 2.86 s | 0.000 | 324 KB |
| `/` | live, before | 100 | 100 | 100 | 100 | 0.94 s, 5 runs | 0.000 | 288 KB |
| `/ru/` | live, before | 100 | 100 | 100 | 100 | 0.99 s, 5 runs | 0.000 | 325 KB |

- `npm run measure:live` on the live site before the merge, five runs after one warm-up request each: `/` 0.99 s and `/ru/` 0.97 s, first byte 95 and 97 ms. The live median sits at the 1.0 s line and moves with where and when it's measured: a cold edge answered in 380–490 ms where a warm one took 84–144 ms.
- `/about`'s LCP is the photo. Observed, it paints 50–60 ms after the request locally, but Lighthouse's simulated slow 4G counts every request that starts before that paint, fonts and lazy chunks included, and reads 2.9–3.6 s. Performance sits at 95–96, against the 0.95 every route has to hold.
- **CI's own medians**, five attempts of three runs each on PR #169, all on the same code:

  | Page | LCP, each attempt's median | Median | Limit | Perf | CLS |
  | --- | --- | --- | --- | --- | --- |
  | `/` | 907, 907, 907, 906, 911 ms | 907 ms | 1000 ms | 100 | 0.022 |
  | `/ru/` | 907, 907, 905, 904, 906 ms | 906 ms | 1000 ms | 98 | 0.090 |
  | `/work/norav` | 906, 906, 907, 905, 908 ms | 906 ms | 1000 ms | 100 | 0.001 |
  | `/about` | 2857, 2901, 2855, 2857, 2913 ms | 2857 ms | 3150 ms | 95–96 | 0.006 |

  The limit is the median plus 10%, rounded up to 50 ms. Attempts differ by under 1% on the text pages and 2% on `/about`, so the margin is four to ten times the noise. The worst attempt sits at 0.92 of its limit. Recalibrate the same way when a change moves an LCP on purpose. `ci.yml` says so too.
- **`npm run measure:live` after the merge**, 2026-12-05 from Yerevan, on merge commit 4d2cb18, which production served about 110 s after the merge (`index-Dzqv3sjH.js`, 317,829 bytes): `/` 0.94 s and `/ru/` 0.94 s, median of 5, first byte 86 and 87 ms. Before it the same script read 0.99 and 0.97 s, with first bytes of 95 and 97 ms. The edge was warm both times, so read the change as within noise. From the comment on PR #169.
- The full before, with Node 20 and each run, is in `.tasks/done/S13-guardrails.md`.

## Baseline, 2026-11-28, S11

Lighthouse 13.6.0, mobile preset, median of 3. Local is `vite preview` of a Node 20 build; live is version 32's site, with version 31 still baked until the closing PR.

| Page | Where | Performance | Accessibility | Best practices | SEO | LCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | local, before | 100 | 100 | 100 | 100 | 0.90s | 0.004 | 267 KB |
| `/` | local, after | 100 | 100 | 100 | 100 | 0.91s | 0.004 | 270 KB |
| `/work/norav` | local, before | 100 | 100 | 100 | 100 | 0.90s | 0.000 | 307 KB |
| `/work/norav` | local, after | 100 | 100 | 100 | 100 | 0.90s | 0.000 | 308 KB |
| `/` | live | 100 | 100 | 100 | 100 | 0.95s | 0.000 | 273 KB |
| `/work/norav` | live | 100 | 100 | 100 | 100 | 0.98s | 0.000 | 312 KB |

**Entry bundle with version 32 baked, Node 20:** JS 362.7 KB raw of 363, 118.2 KB gzip of 119; CSS 98.3 KB raw, 14.7 KB gzip. Still under 1 KB of gzip left: the snapshot should leave the entry chunk before the next sizeable publish.

## Baseline, 2026-11-22, S9

Version 31 with palette B, built from the closing PR, Lighthouse 13.6.0, mobile preset, median of 3, local `vite preview`. On the live site, re-measure after the deploy.

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | 100 | 100 | 100 | 100 | 0.90s | 0.004 | 267 KB |
| `/work/norav` | 100 | 100 | 100 | 100 | 0.90s | 0.000 | 307 KB |

**Entry bundle with version 31 baked, Node 20:**
- JS: 362.4 KB raw against a 363 KB limit, raised from 362 in S9's closing PR; 118.1 KB gzip of 119.
- CSS: 96.5 KB raw, 14.3 KB gzip.

The gzip budget has 0.9 KB left, so the snapshot should leave the entry chunk before the next sizeable publish.

## Baseline, 2026-11-21, S8

Live site, content version 29, Lighthouse 13.6.0, mobile preset, median of 3 runs:

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | 100 | 100 | 100 | 100 | 0.92s | 0.000 | 267 KB |
| `/about` | 100 | 100 | 100 | 100 | 1.09s | 0.000 | 313 KB |
| `/work` | 100 | 100 | 100 | 100 | 0.92s | 0.000 | 262 KB |
| `/work/proof` | 99 | 100 | 100 | 100 | 2.14s | 0.000 | 293 KB |
| `/work/nova-prism` | 100 | 100 | 100 | 100 | 0.94s | 0.000 | 437 KB |
| `/work/norav` | 100 | 100 | 100 | 100 | 0.92s | 0.000 | 309 KB |

Entry bundle unchanged from S6: JS 359.5 KB raw, 117.0 KB gzip, of 119 KB.

## Baseline, 2026-11-12, after S6

Lighthouse 13.6.0, mobile preset, one run each, on a local build of the release's snapshot. Live numbers come after the snapshot PR deploys.

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | 100 | 100 | 100 | 100 | 0.9s | 0.004 | 264 KB |
| `/work` | 100 | 100 | 100 | 100 | 0.9s | 0 | 259 KB |
| `/work/proof` | 95 | 100 | 100 | 100 | 2.9s | 0 | 291 KB |
| `/work/nova-prism` | 100 | 100 | 100 | 100 | 0.9s | 0 | 434 KB |
| `/work/norav` | 100 | 100 | 100 | 100 | 0.9s | 0 | 306 KB |

`/work/proof` reads 96 and 2.7s locally on version 28 too, against 2.2s live. Its LCP is the widget, which renders after the entry chunk, and the snapshot in that chunk grew with the case studies.

**Entry bundle with version 29 baked in, Node 20:** JS 359.5 KB raw, 117.0 KB gzip, of a 119 KB limit; CSS 96.3 KB raw, 14.3 KB gzip. The next sizeable publish will need the limit raised, or the snapshot moved out of the entry chunk.

## Baseline, 2026-11-10, after S5

Measure later work against these. Content version 28, live site, Lighthouse 13.6.0, mobile preset, median of 3 runs:

| Page | Performance | Accessibility | Best practices | SEO | LCP | FCP | TBT | CLS | Speed Index | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | 100 | 100 | 100 | 100 | 1.3s | 1.3s | 0 ms | 0.004 | 1.3s | 265 KB |
| `/about` | 99 | 100 | 100 | 100 | 1.6s | 1.4s | 0 ms | 0.000 | 1.7s | 312 KB |
| `/work` | 100 | 100 | 100 | 100 | 1.1s | 1.1s | 0 ms | 0.000 | 1.2s | 260 KB |
| `/work/proof` | 99 | 100 | 100 | 100 | 2.2s | 1.0s | 0 ms | 0.000 | 1.5s | 286 KB |

D11 holds: LCP under 1.5s on `/`, 95+ in every category, a skip link and one H1 on every page, no sideways scroll at 375px, nothing running under reduced motion. `/`'s LCP read 0.92s after S4 with the name as the H1; the thesis, set larger, is the LCP element now. Accessibility is 100 everywhere, so a contrast slip no longer lands on the CI threshold.

**Entry bundle after S5's cleanup, Node 20:** JS 347.3 KB raw, 112.6 KB gzip; CSS 96.7 KB raw, 14.3 KB gzip. The limits in `scripts/check-bundle-size.mjs` are unchanged.

## Baseline, 2026-11-07, after S4

Content version 27.

**Lighthouse 13.6.0, mobile preset, median of 3 runs, live site:**

| Page | Performance | Accessibility | Best practices | SEO | LCP | FCP | TBT | CLS | Speed Index | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | 100 | 95 | 100 | 100 | 0.92s | 0.92s | 0 ms | 0.000 | 1.03s | 287 KB |
| `/about` | 76 | 95 | 100 | 92 | 7.59s | 1.00s | 0 ms | 0.000 | 2.39s | 1,124 KB |
| `/work` | 83 | 96 | 100 | 100 | 4.71s | 0.99s | 16 ms | 0.040 | 2.27s | 1,157 KB |
| `/work/proof` | 99 | 95 | 100 | 100 | 2.17s | 0.99s | 0 ms | 0.000 | 1.54s | 264 KB |

Before S4, on content version 26:

| Page | Performance | LCP | FCP | CLS | Transfer |
| --- | --- | --- | --- | --- | --- |
| `/` | 98 | 1.88s | 1.88s | 0.000 | 449 KB |
| `/about` | 71 | 9.07s | 1.90s | 0.000 | 1,307 KB |
| `/work` | 76 | 5.36s | 1.86s | 0.017 | 925 KB |
| `/work/proof` | 88 | 3.69s | 1.87s | 0.000 | 449 KB |

**D11 on the live site, measured 2026-11-07:**

| Target | Result |
| --- | --- |
| LCP under 1.5s on mobile | Met, 0.92s |
| Lighthouse 95+ | Met: performance 100, accessibility 95, best practices 100, SEO 100 |
| No WebGL on the hiring path | Met. No WebGL context on any of the 10 pages checked, demos included |
| Full keyboard use | Met on `/`: every control is reached by Tab at 1440px and 375px, with no trap and a focus style, and Enter follows a link and opens the phone menu. Keyboard use inside widgets isn't checked. There's no skip link yet, which is in S5: 8 stops before the content at 1440px |
| Reduced-motion support | Met on `/`: with the setting on, at 375px, no animation is running after scrolling to the end and nothing stays invisible. It reads the same with the setting off |
| Enforced in CI | Yes. Lighthouse fails the build at these targets, on the median of 3 runs, along with `size:check` and `prerender:check` |

Accessibility sits exactly on 95, so the first new contrast failure in S5 can turn CI red.

What the runs point at:

- `/about`: the LCP element is the 860 KB photo with `loading="lazy"`. S5 replaces it.
- `/work`: the collage is no longer lazy, but it's still what LCP waits for. Its 0.040 CLS coincides with Inter 400 arriving and the intro paragraph re-wrapping. S5 replaces the page.
- `/work/proof`: the demo replaces its placeholder, and that counts as the LCP.
- Accessibility: `color-contrast` is the only failure, on every page. SEO on `/about`: one link isn't crawlable (`crawlable-anchors`). Both are in S5.

**Entry bundle, Node 20, built from the committed snapshot.** `npm run size:check` enforces it in CI. Only what `index.html` loads up front counts:

| | Before S4 | After S4 |
| --- | --- | --- |
| JS raw | 629.1 KB | 360.4 KB |
| JS gzip | 215.3 KB | 117.7 KB |
| CSS raw | 150.1 KB | 125.8 KB |
| CSS gzip | 20.4 KB | 16.3 KB |
| Preloaded chunks | `motion`, `gsap` | none |

`scripts/check-bundle-size.mjs` holds these numbers, rounded up to a whole KB. KB here is 1,000 bytes, as in Vite's output. The snapshot sits inside `index`, so a rebake after a big publish can need a higher limit, and S5's copy will.

**Lighthouse CI.** On GitHub's runner the build reads performance 96–98 and LCP 0.92s, with TBT from 24 to 169 ms, and only the median run counts. It now fails the job. Each CI run keeps its reports in a `lighthouse` artifact, because a passing run prints no numbers. A CI pass still doesn't prove D11 on the live site, so measure there after a change that could move it.

## Audit, 2026-11-07

`web-quality-audit` on the live site, content version 27. Lighthouse 13.6.0, mobile preset, median of 3 runs: `/` 98 with LCP 1.92s, `/about` 71 with 8.89s, `/work` 78 with 5.24s, `/work/proof` 88 with 3.59s. No regression from the baseline above.

- **Passed:** reduced motion (no running animations at 375px, against 1–7 without it), no sideways scroll at 375px, no site errors in the console, source maps closed, admin APIs return 401 without a session.
- **Done in S4:** self-hosted fonts, no count-up on the numbers strip, real 404s, long cache on hashed files.
- **Done in S5:** H1 on every page, skip link, contrast, the Email link on `/about`, photo delivery, the sitemap check.
- **Done in S8:** `nosniff`, `Referrer-Policy` and `X-Frame-Options` on the site and the CMS. No CSP yet.
- **Paused:** `ask`, so its rate limit no longer matters. The limit is per instance, so if `ask` ever comes back, a spending cap would be the real limit.
- **Not checked:** field data, screen readers, real phones, and keyboard use inside widgets and modals. `ask` couldn't answer in S8, for lack of credit; its prompt matches `facts.md`, and `claude-sonnet-5` is still a valid id.

## Blocked

Nothing.

## Owner's open items

None of these blocks anything. Milestone 3 closed without them.

- When to start the Lab track (answered 2026-12-13, "Decided 2026-12-13: the Lab is a track of its own" below): a later run of sessions where each Lab project is refactored on its own. Until it starts, the Lab's old home-page form stays in the code.

- Optional: generate the Lab plate from `docs/plan/asset-prompts.md`, section 3. If it exists by S17, it becomes the specimen's poster.
- Set `SITE_DEPLOY_HOOK_URL` where a session's `release:production` reads it, so a publish rebuilds the site without a snapshot PR (G2).
- Collect two real testimonials. They don't block anything.
- Content backups are on the Desktop and can go whenever you like, since production has moved on:
  - two from S6, `norav-content-2026-11-10.dump` and `-11-12.dump`;
  - four from S12, `norav-content-2026-11-28.dump`, `-1442`, `-1517` and `-2151`. A session's delete was refused;
  - one from the Lab link, `norav-content-2026-12-04-lab.dump`, version 35. A session's delete was refused again.
  - one from S22's era, `norav-content-2026-12-11.dump`;
  - S23's, `norav-content-2026-12-12.dump`, version 40 before 0049. The rehearsal's data folder `/tmp/norav-s23-pg` is also left, since the hook refused its removal; a reboot clears it.
- Two skills in the main checkout's `.claude/skills/`, `code-quality` and `task-blueprint`, have no row in `SOURCES.md`: nothing records where they came from or that they were reviewed. Add a row for each, or remove them. Found in S23; `apple-design` got its row on 2026-12-13 (`emilkowalski/skills`).

## Decided 2026-12-13: the Lab is a track of its own

The owner's answer to S26's G4 question, relayed to S27: everything about the Lab is a separate topic for later, where each Lab project is refactored on its own. So no Milestone 4 session deletes the Lab's old home-page form: `LabTeaser`'s section form, `LabCard`, the WebGL specimen (`LabSpecimen` and `src/gl`) and the `.lab-*` rules in `src/index.css` stay, though nothing published draws them since version 42. Milestone 4's stylesheet work fits in the room left without them.

## Decided 2026-12-13: the S24 pick

The owner, in one grilling round, said yes to all three recommendations:

- Comp B, "Night portrait", is the direction (D5): dark, the photo's own ground `#0F131E`, the portrait unframed and bleeding off the first screen, one coral `#FF6A4D` for actions.
- From comp A, the four numbers as one sentence, each source beside its number, not a row of large figures.
- The faces are Sofia Sans Extra Condensed, Sofia Sans and JetBrains Mono, self-hosted under the SIL OFL 1.1. They replace Inter and Inter Tight.

## Decided 2026-12-13: Milestone 4

The owner, in two grilling rounds, answered "yes" to every recommendation:

- The Goal stays. Milestone 4 changes the presentation: a full redesign, not a polish, with today's look as the anti-reference and the content and facts kept.
- S24 renders three first-screen comps of the home page, one of them light, on a branch that never merges, and the owner picks one. D5's palette and faces are open until then; its motion rule stays (G7).
- The home page: hero with the photo (D14), the three case studies as large cards with real screenshots, the four numbers, the three latest roles, contact. The live demos move to `/work` with one line left on the home page (D4). The Lab teaser moves to the footer. The terminal footer stays, restyled.
- D11's speed and the budgets stay. Everything new is editable from the CMS, images through the media library. `testimonials` stays unplaced until two real ones exist (D19). The dead kit CSS goes in S25 (G4). The router stops resolving `site` as a page.
- Both languages, one copy review per session (D23).
- `impeccable` (`pbakaus/impeccable` at `6a5c946`) is installed in the main checkout's `.claude/skills/`, recorded in `SOURCES.md`. Its launcher downloads a binary, so sessions read its playbooks and don't run it.

## Decided 2026-12-04: Milestone 3

The owner asked for one document covering what's done, what's left, what to change and where to start, with the site to become "the best, full of interactive and creative components, animation, illustrations and assets". Three grilling rounds settled the following, and the owner approved the plan.

- **Format.** The plan in English in `docs/plan/`, and a Russian version for the owner as a Claude Doc, which stays untracked. Milestone 3 is eleven short sessions, one PR each, starting each other (D24).
- **Rich but fast.** The live median LCP of `/` stays under 1.0 s, the bundle budgets and reduced-motion support stay, and anything heavy loads after first paint (D11, changed under G7).
- **Engineered and alive.** One purposeful animated or interactive idea per section, the demos still the main signature, joined by systems drawn in code (D4 and D5, changed under G7).
- **WebGL** on the hiring path only after first paint, on visibility, behind a poster, off under reduced motion, Save-Data and on low-end devices, one context per page. The site's own WebGL2 helper, no 3D library (D11).
- **Assets.** Drawn in code first. Generated images stay atmosphere only, made by the owner from a session's prompts. 3D is built in code or comes from a CC0 model with its licence recorded; the Lab's scans aren't used (D12).
- **Copy.** What's published stays. New words are only short captions and labels in English and Russian, traced to `facts.md` or published copy, with one review in each session that adds them: S15, S16 and S20.

## Decided 2026-12-04: the footer links to the Lab, and the router keeps to its own pages

- The footer's page links end with Writing, then Lab, then the language switch. Lab is a `navigation` entry whose `external` is the path `/lab/`: a path loads in the same tab and stays unprefixed on `/ru`, while a full URL still opens a new tab. `//host`, `/\host` and a slash followed by a tab or newline count as full URLs.
- `useRouterLinks` takes a click only when `rendersHere` (`src/content/address.ts`) says the app can draw the address in the language it holds. The Lab's rewrite, the CV's redirect, the other language and a real 404 load from the server. Until #165, "Open the Lab", the footer's CV and «Русский» drew this site's NotFound or kept the English copy.

Details are in `.tasks/done/footer-lab-link.md`.

## Decided 2026-12-04: case-study figures hold their file's own frame

- A figure reserves its file's real ratio from the first paint, so nothing below it moves when the file arrives. The old shift was 80 px at 1440 px wide.
- A library file's size comes from the library at publish, onto the figure's optional `width` and `height`. Nobody types it, and a size stored with a figure is dropped unless the library vouches for it.
- A site file in `public/assets/case-studies/` is measured by `npm run images:sizes` into `src/content/image-sizes.json`. A test fails until the file matches the folder. Only WebP and PNG: a JPEG is refused, because its header ignores EXIF orientation.
- Anything else keeps the 16:9 or 9:16 frame, and so does a video's poster.
- Library rows measured before 2026-12-04 keep the size they were stored with, which ignored orientation. No live figure uses one.

Details are in `.tasks/done/figure-real-ratio.md`.

## Decided 2026-12-03: ECC

The owner asked for ECC in this project, used for every task. It is the `ecc@ecc` plugin at v2.2.3, declared in `.claude/settings.json`, with its `common`, `typescript`, `web` and `react` rules in `.claude/rules/ecc/`. Hooks run on the `standard` profile, with two of them off, and superpowers is off in this project. How to work with it, and where the plan overrides it, is in "ECC" in `CLAUDE.md`. The owner also asked for ECC to keep memory and instructions current: every session now ends with `/ecc:learn-eval`, and "Memory and instructions" in `CLAUDE.md` gives each kind of fact one home. Details are in `.tasks/done/ecc-setup.md`.

On 2026-12-11 the owner approved trimming what ECC loads: eight agents listed instead of 68, and no SessionStart context. Details in `.tasks/done/ecc-trim.md`.

The same day the owner approved the same for the Vercel plugin in this project: no SessionStart text, and its three agents denied. Its skills stay, and other projects keep the plugin as it is. Details in `.tasks/done/vercel-plugin-trim.md`.

## Decided 2026-12-03: `user:add` hides the password

- On a terminal it asks twice, because a typo nobody saw would re-password the live account to something nobody knows. Piped input is read once.
- It refuses control characters, since Tab or Escape would make a password the sign-in form can't take.
- `--password` works for the embedded database only. npm prints the command line back, so `user:add:production` refuses it.
- The runbook still sends the owner to the Mac's Terminal app: a session can read the app's Terminal panel, and a password typed at the shell prompt by mistake would show there.

Details are in `.tasks/done/user-add-hidden-password.md`.

## Decided 2026-12-03: the admin shows site paths from the site

- A root-relative path such as `/og/work.png` or a Lab poster previews from the first `SITE_ORIGIN` entry, which `next.config.ts` bakes into the admin as `SITE_CANONICAL_ORIGIN`. Library references and absolute addresses are unchanged.
- Locally that entry is `https://norav.dev` (or the fallback), not `localhost:5173`, so the admin needs no site dev server. A file added to `public/` on a branch previews only once it's deployed.

Details are in `.tasks/done/cms-site-path-previews.md`.

## Decided 2026-12-03: the import refuses before writing

- `npm --prefix cms run import` builds and checks every block and entry in `cms/src/lib/import-content.ts` first, and writes nothing if one fails the registry. It doesn't skip an unknown type with a warning, and it no longer half-writes a database.
- A CMS test fails when the registry loses a type the import still places, so removing a block type reaches the import in the same PR.

Details are in `.tasks/done/import-skips-removed-blocks.md`.

## Decided 2026-11-28, S12

Asked with the `grilling` skill. The owner said yes to every recommendation, all three times ("Да, все три", "Да, все три", "Да, всё"):

- **Round 1:**
  - the first post, on the publish pipeline, in English only, covering decisions and costs and not who or what wrote the code;
  - `/writing` linked from the footer and from `/work/norav`, and not from the menu until there are three posts;
  - Russian for the whole site after the post, addressed as «вы», with the CV, the post and the Lab in English;
  - no testimonials in S12, since none were sent.
- **The post's review (G3):** published as written. The two paragraphs that state the owner's reasons stay, and so does the line about the unpublished theme draft at 1.37:1.
- **The Russian review (G3):**
  - published as written;
  - the thesis is «Масштабные интерфейсы и системы под ними.»;
  - the name is Cyrillic in Russian copy and Latin where the profile shows it (the About H1, as on the CV);
  - job titles and "Senior Fullstack Engineer" stay English, as on the CV.

## Decided 2026-11-28

The owner's answers to S11's first round, asked with the `grilling` skill. All four recommendations, in one "yes":

- **What to generate:** one image, the plate behind the Lab teaser on `/`. Share cards are drawn in code. The hero backdrop, case-study covers and the 404 illustration are cut (`docs/plan/asset-prompts.md`, section 2).
- **Subject:** A, five glass vessels joined by one copper wire. B only if A won't come out clean.
- **Tool:** the one the owner already pays for, named to the session for the record. No subscription.
- **Hand-over:** 3–4 variants, 21:9 or 16:9, at least 1920 px wide, PNG, in `~/Desktop/norav-plates/`.

## Decided 2026-11-27

The owner's answer to S10's question, asked with the `grilling` skill:

- **`/work/norav`'s API routes:** "30+", a floor like the CV's and the page's other counts. The page says "28"; `main` has 32 route files under `cms/src/app/api`. S11's release writes it, in S11's migration, so there is no separate publish. Until then version 31 says "28".

## Decided 2026-11-22

The owner's answers to S9's questions, asked with the `grilling` skill:

- **The teaser's copy and the catalog's nine lines:** published as written.
- **web3 in the site's catalog:** left out. Its title names a "Do not use" claim. It stays in the Lab.
- **`/work/norav`'s counts:** floors, like the CV. "35+" migrations, and no count of block types. Written by 0037 with S8's two fixes.
- **The theme:** a new one. The owner's CMS draft failed contrast, so B ships: the same hues and background, the green a step darker, the rust lighter. D5 is updated.

## Decided 2026-11-21

The owner's answers to S8's questions, asked with the `grilling` skill:

- **Content fixes:** "594 automated tests" on `/work/norav` becomes "590+", and "Vue.js" comes out of the profile's `knowsAbout`. Both texts are approved. S9 carries them in its own migration and release, so two releases don't compete for a migration number.
- **CV:** the norav.dev line now says "35+ migrations, 25+ API routes", which stays true as both counts grow. `public/Norayr_Avetisyan_CV.pdf` is re-exported from the source, without the phone, the way S1 did it. Its text differs from the last export only in those two numbers.
- **Branch protection on `main`:** on. See "Merging (D20)" in `docs/plan/README.md`.
- **Commit metadata:** the third person's e-mail and the "GenSpark Developer" commits stay. History isn't rewritten.
- **Worktrees:** the four finished ones are deleted, with their local branches.
- **`creative-lab`:** stays private (D18). Its scan found no secrets, but some images have no recorded source: neon-masks' 14 scans (24.5 MB), accordion's four generated images with Google C2PA credentials, and images in health, eyewear, coffee, olympus, prizma and tactile-material. Before it can go public, each image needs a confirmed source, or has to come out of the repo and its history.
- **Lab exhibits:** all ten stay (D8), web3 included at about 47 fps at 375 px under the throttle.
- **The old CV:** goes on its own with the sweep at version 35.
- **Proof App's footage:** dropped. The study stays as it is, and `docs/plan/proof-shot-list.md` is kept in case it's wanted later.
- **`ask`:** paused. The Anthropic account won't be topped up. The command stays hidden behind `ASK_ENABLED` in `src/lib/ask.ts`, `/api/chat` answers 503 while it is off, and its code stays. Don't raise it with the owner again; it comes back only if the owner brings it up.

## Tech debt register

- **Lab:** ten exhibits are Russian-first and stay out (aero, aether, black-hole, chronos, cyber-city, echoes, forma, nexus, and most of neon-os); translating them would widen the set. Auto-fix could not be turned on for Norav PRs from a session started in the `creative-lab` folder, so S7 watched them by hand.
- Collection rows and settings keep revisions like sections do, with no screen to read them. Nobody has asked for one.
- **Lab, small:** the shell's status bar prints "WEBGL 2.0" whatever the browser has; `lab-tabs` rows in other exhibits may still overflow at 375 px (only the public ten were checked).

- `npm audit` still reports two causes in `cms/`, both pinned upstream and neither reachable here. Next 15 pins `postcss` 8.4.31, which only runs at build time on the CMS's own CSS. `@vercel/cli-config` pins `zod` 4.1.11, and only parses local CLI config files. Checked in S8: unchanged, and the fixes are now majors, Next 16 and `@vercel/blob` 2.4. The site's 10 moderate reports are `minimatch` inside `eslint` and `typescript-eslint`, which are dev tools, and `npm audit` only offers a major-version change.
- `.env.example`'s comment on `CMS_URL` doesn't mention that `/api/chat` reads it at runtime too. Sessions don't open `.env*` files, so the owner or a rule change has to fix it.
- Block copy states facts in its own words, reviewed against `facts.md` in S5: the hero, the numbers, the timeline's experience rows, the FAQ. Nothing keeps it in step with the profile automatically; the About stack and the terminal's `cat stack.txt` and `cat about.txt` read the profile.
- The CMS's Experience collection and the profile's roles both hold the career. The timeline reads the collection, worded for a page; the terminal reads the profile, worded for `ask`. Change both, `facts.md` first.
- The seed data no longer holds banned claims, but `seed.mts`, `import-content.mts` and `legacy-i18n` still hold other old copy. No published page uses them, and S8's scan should catch the rest.
- No local setup has a blob store, so a change to direct upload can only be tested for real on production. The token, the checks and the recording have tests.
- Migrations 0016–0027 hold old copy, and they are append-only, so a brand-new database still gets it in its drafts. 0034 rewrites what the live pages show, and leaves a database with no hero untouched.
- Two kit sections are left, `kit_writing` (placed on `/writing` since S12) and `kit_faq`. Their stylesheet is in a lazy chunk, and a prerendered page that renders a kit section links it in its head (`prerender.mjs`, checked by `prerender:check`). S23 removed the other four with `capabilities` and `proof_detail`: 0049 soft-deleted their rows, and PR 2 took them out of the registry.
- The terminal's `neofetch` says "Shell: zsh 5.9" because its published title bar and status line say zsh. The lines that name libraries, versions and the package count are checked against `package.json` by `terminal-strings.test.ts`; the `ls` tags are not.
- `/work/norav` says the home page's LCP is under a second. Live medians: 0.92 s (S8), 0.95 s (S11), 0.94 s (2026-11-28), 0.99 s (S13, before its merge), 0.94 s (S13, after it), 1.06 and 1.03 s (the 2026-12-07 audit), 1.01 and 0.97 s (after PR #171, which put the stylesheet in the head), 0.98 and 0.94 s (after S16's deploy, with `/ru/` at 1.02 and 1.01 s, past the line, though S16 left the entry and the home page the same size), 0.98 and 0.95 s (after S17's deploy, with `/ru/` at 0.95 and 0.96 s), 1.00 and 1.00 s (after S18's deploy, with `/ru/` at 1.01 and 1.02 s, on the line; three more Lighthouse runs read `/` at 0.95, 1.00 and 0.95 s and `/ru/` at 1.01, 1.00 and 1.00 s, and fetched no poster, clip or diagram chunk, so the only weight S18 put on the first load is 1.3–1.4 KB gzip of inline schematics), 0.99 s (after S19's deploy, `/ru/` 0.97 s), 0.98 s (after S20's, `/ru/` 1.00 s), 0.99 s (after S22's, `/ru/` 0.99 s), 1.00 and 0.99 s (after S23's two deploys, `/ru/` 0.99, then 1.02 and 1.00 s). CI fails `/`, `/ru/` and `/work/norav` above 0.9 s on its own runner since PR #171 (1.0 s from S13), and `npm run measure:live` fails above 1.0 s on production. CI can't see the network or the edge, so run `measure:live` after any deploy that could move the first paint. The live median sits close to the line.
- The hero's subtitle moved when the web fonts swapped in: CLS 0.022 on `/` and 0.090 on `/ru/` on CI's runner since before S13, with 0.018 and 0.040 at 375 px whenever Inter came late. Since S23's follow-ups, `Inter Fallback` (local Arial sized to Inter at 400, 500 and 600) holds the lines. With both Inter families held for 3 s, `motion:check` reads 0 at 320 and 375 px on `/` and `/ru/`, and NexusRoute's blueprint at 320 and 412 px went from 0.016 and 0.017 to 0. 0.0046 is left on `/` at 412 px. Read CI's CLS on the next runs to confirm.
- `/ru/work/`'s 45 px shift on phones, when its Russian H1 re-wrapped as the Cyrillic Inter Tight arrived, is gone since S23: `Inter Tight Fallback` (`src/styles/fallback-fonts.css`), a local Arial Bold sized to Inter Tight 900, sits second in `--font-display`. With the face held for 3 s, `motion:check` reads no shift at 320, 375, 390 and 412 px. Check it live with Lighthouse after the deploy.
- `/writing`'s 0.13 shift on phones is gone since S23, by the same fallback face: with Inter Tight held for 3 s, `motion:check` reads 0.1139 at 375 px before and 0.0006 after, and 0.0006 to 0.0009 at 320 to 412 px in both languages.
- `main` has been protected since 2026-11-21, admins included, so a merge past a red check is refused. A merge by the job's token doesn't run CI on `main`, because GitHub skips workflows for it, and the branch doesn't have to be up to date first. Vercel still deploys.
- Fonts: fontsource's Latin files, plus seven Cyrillic faces in `src/styles/cyrillic-fonts.css` that carry their own `unicode-range`, since fontsource's per-subset files carry none. A page fetches the Cyrillic ones only where it draws Cyrillic.
- A page published since the last build returns 404 with the right content until the rebuild finishes, and its `noindex` from `404.html` stays until the next full load. A publish triggers that rebuild, so the window is short.
- The Lab teaser can show a generated plate (`settings.plate` and `content.plateCaption`, both empty). `scripts/duotone-plate.mjs` and `docs/plan/asset-prompts.md` say how to make one. Optional since Milestone 3: S17 draws the subject in code, and a plate becomes its poster.
- Motion off the tokens, kept on purpose by S23's sweep: the map's `flyToBounds` takes 1.2 s, an arc across the map that no 500 ms token would read as travel, and it's off under reduced motion. The `animate-pulse`, `ping` and `spin` on live and loading states stay as status signals; the reduced-motion clamp in `index.css` stops them.
- A release still reports `rebuild: not_configured`, so a publish from a session needs a snapshot PR before the first paint is current. S5's took about ten minutes from release to deploy. → the owner's open items.
- `cms/scripts/link-block-images.mts` still has a pass for `bento_grid`, which no live row has had since 0034. It finds nothing and does no harm.
- `npm --prefix cms run import` puts every block on the home page, the layout from before 0012 gave each part of the site its own page. A fresh embedded database therefore doesn't match the live arrangement.
- `/about`'s photo is the site's own file, `public/assets/img/norayr-avetisyan.webp`, not a library item. Replacing it is a commit, not a CMS upload. The owner was offered a new photo and kept this one.

## Decisions

See `docs/plan/README.md`.

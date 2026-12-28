# norav.dev plan

The current plan for the site and CMS. It overrides older documents wherever they conflict.

## Goal

A hiring manager or tech lead spends 2–3 minutes on the site and concludes this is a senior fullstack engineer worth talking to. A recruiter skimming for 30 seconds gets the role, level and contact. Creative work proves craft and doesn't set the direction.

**Milestone 1 is a version good enough to share:** true content, a clear path through the work, and nothing that contradicts the CV. Everything else can follow it.

**Milestone 3 makes the site show the work as well as tell it:** one purposeful animated or interactive idea per section, code-drawn illustrations of the systems the case studies describe, and a landing page that still paints in under a second. `docs/archive/plan/milestone-3.md` holds its design.

**Milestone 4 turns the site into a business card:** a new visual direction the owner picks from three comps, a home page that says who, what and how to reach in one pass, with the photo and the three case studies large, and the same speed. `milestone-4.md` holds its design.

## Where this comes from

| Source | Status |
| --- | --- |
| This plan | Current |
| `docs/plan/lab.md` | Current. How the Lab is built, published and checked, and its audit of 2026-12-14 |
| `docs/plan/milestone-4.md` | Current. Milestone 4's design: the audit behind it, its principles, the home page as a business card, the order and the risks. Its decisions are D4, D5 and D14 here |
| `docs/archive/plan/milestone-3.md` | Archived with Milestone 3, done 2026-12-13. Its design: principles, the idea for each section, the WebGL decision, ranked improvements and risks. Its decisions are D4, D5, D11 and D12 here |
| [Redesign brief, Sep 2026](https://claude.ai/artifact/Jn3Se1kLhN6vToytzj9DvT) | Base for audit, voice, structure, copy and image prompts, except where the decisions below override it |
| `docs/archive/2026-09-redesign/specs/2026-09-22-site-redesign-design.md` | Same |
| `docs/archive/2026-09-redesign/plans/` | Replaced by this plan. Don't work from them |

Most of the brief's code cleanup shipped: the ambient layer, three.js and fragment navigation are gone. Its copy, new structure, kit deletion and redirects did not, and production content has not changed since 11 Sep. So this plan finishes that work and doesn't start another redesign.

## Decisions

| # | Decision |
| --- | --- |
| D1 | The site's main job is fullstack hiring at remote EU/US product companies. A recruiter should understand the role, each job's format and the overlaps in 30 seconds. No contract door, no Staff (owner, 2026-12-19, G7; it was "senior fullstack hiring") |
| D2 | Headline: "Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows". No "Senior" in it, or anywhere else on the site or the CV: the case studies show the level (owner, 2026-12-19, G7; it was "Senior Fullstack Engineer: TypeScript, React, Next.js, Node.js"). H1 stays the thesis: "Interfaces at scale, and the systems under them." |
| D3 | Five full case studies, the client work first: Yerkir Real Estate, Fendr (owner, 2026-12-28: second, five desktop and five phone screens, their data made up and blurred, published on the owner's word that the client allows them), Nova Prism, norav.dev with its CMS, labelled a personal project, and Yerevan Hood, the owner's mini-startup with friends. Proof App is one line in the timeline, with no case study or page (owner, 2026-12-19, G7; there were five, with Proof App). Employer work gets short entries with approved metrics only, no screenshots or internals. Fendr is one exception. Yerkir is the other, because the client approved a case study (owner, 2026-12-14): screenshots of the public site, whose redesign is live since December 2026 and is shot there, with the agency's phone number blurred (owner asked for new ones, 2026-12-28), CRM screenshots only from the anonymized testing copy, with the rows of every table smeared in the picture itself (owner, 2026-12-18), and none of the private details `facts.md` lists. Before 2026-12-14 there were three, without Yerkir |
| D4 | No live demos. NexusRoute, OmniGrid, FilterGraph and MerchForge are gone with their code and pages, and the Lab's exhibits stand in their place on the home page, on a moving belt of cards (owner, 2026-12-20). The case studies lead the page, with code-drawn illustrations of the systems they describe (owner, 2026-12-13, G7). Before that the demos had a section on `/work`, and until 2026-12-13 they were the home page's main signature |
| D5 | Visual direction: comp B, "Night portrait", which the owner picked from three comps in S24, with today's look as the anti-reference (owner, 2026-12-13, G7). It is dark: the ground is the photo's own background, the portrait stands in the page with no frame and bleeds off the first screen's right edge, and the name sits beside the face like a title card. Since 2026-12-19 a robot stands in the portrait's place there (D14). Palette: ground `#0F131E`, raised `#171C2A`, ink `#F1EEE8` (16.02 on the ground), secondary ink `#A7ABB8` (8.09), coral `#FF6A4D` for actions only (6.55 on the ground, and the ground on coral 6.55), green `#6FD08C` for the open-to-work dot (9.78). Nothing glows. Faces, all SIL OFL 1.1 and self-hosted: Sofia Sans Extra Condensed for the name and headings, Sofia Sans for text, JetBrains Mono only for data and the terminal. From comp A it borrows the four numbers as one sentence, each source beside its number, not a row of large figures. The comps are on `claude/s24-comps` (PR #198), the three directions in `.tasks/done/S24-comps.md`. S25 wrote these values into `packages/design-tokens` and the theme, live with version 41 on 2026-12-13. Before it the tokens were green `#338316` on deep navy `#010123`, rust `#C32C14` only for live states (owner, 2026-11-22; before that crimson `#B51A2B` on `#0a0a1a` with cyan `#22d3ee`). What stays through the redesign: every section gets one purposeful animated or interactive idea that explains the work, and nothing else moves. Under reduced motion, fewer and gentler changes, not none (owner, 2026-12-04, G7; it was "engineered restraint, type-led and mostly still"). The rules are in `docs/plan/milestone-3.md`, and in the Motion section of `docs/DESIGN_SYSTEM.md` once S14 writes it. Since 2026-12-20 every button is liquid metal, a chrome rim round a dark or a coral face, and the cards are lightly glass (owner; "Metal and glass" in `docs/DESIGN_SYSTEM.md`). Still nothing glows. S25 kept the token names, because published snapshots carry them: `crimson-*` holds the accent and `cyan-*` the second colour, whatever they are |
| D6 | The brief's "Learning now" section and status ledger are removed. n8n, Make, Zapier and LangChain aren't claimed. The automation page stays gone |
| D7 | Creative-Lab keeps its own repo and deployment. The site draws `norav.dev/lab` and `/lab/<id>` as its own pages, in the CMS page tree, with its own header and footer, and each exhibit runs inside its page in a frame, from the Lab's deployment in embed mode (`lab.md`, "The embed contract"). The rest of the site loads none of the Lab's code. "Lab" means Creative-Lab only (owner, 2026-12-15, G7; it was "served at `norav.dev/lab`" behind a rewrite, where the Lab drew copies of the site's header and footer that drifted) |
| D8 | 8–10 Lab exhibits go public, in English, chosen by audit for mobile, performance and asset licences. The session chooses, and the owner can veto any of them once they're live |
| D9 | No framework migration. Vite, React, the snapshot pipeline, tokens and block registry stay. Routes get prerendered at build time |
| D10 | The custom CMS stays, and it's shown as a product. Milestone 1 adds a profile-facts source, a case-study block and video support. Milestone 2 adds revision restore, metadata editing and a Lab catalog |
| D11 | Targets for the landing page: the live median LCP of `/` stays under 1.0 s on the Lighthouse mobile preset, as `/work/norav` claims; Lighthouse 95+; full keyboard use; reduced-motion support. CI fails past the bundle budgets, below 95, or past an LCP threshold S13 sets from CI's own median (target 1.2 s). WebGL, canvas and video load only after first paint, on visibility, behind a static poster. WebGL is off under reduced motion, Save-Data and on low-end devices, with at most one context per page (owner, 2026-12-04, G7; it was "LCP under 1.5s on mobile" and "no WebGL on the hiring path"). `measure:live` lets Lighthouse load each page once, uncounted, before its five runs. That warms every file of the page at the edge, where it used to warm only the documents (owner, 2026-12-16) |
| D12 | Media tiers: (1) real recordings and screenshots for anything showing the work, (2) code-driven animation, (3) generated images for atmosphere only, never presented as product output. No AI video and no new subscriptions in Milestone 1. 3D comes only from geometry built in code, or from CC0 models with their source and licence recorded next to the file. The Lab's 14 `.glb` scans aren't used, because nothing records where they came from (owner, 2026-12-04) |
| D13 | English first. Milestone 1 is English only. Multi-language support stays in the CMS, and Russian comes back in S12 |
| D14 | Your name is the main identity, and the logo is a small mark and favicon. A real photo goes in About, never an AI portrait. The home page's hero shows a robot of our own drawing and no face (owner, 2026-12-19; from 2026-12-13 the photo was in both) |
| D15 | Content is drafted from code and `facts.md`, written in plain first person. The owner corrects every piece, and nothing publishes without review |
| D16 | The site's CV is at `/cv`, with an email address and no phone number |
| D17 | The terminal stays as a footer easter egg. Its prompt reads from the facts source. `ask` is paused (owner, 2026-11-21): hidden behind `ASK_ENABLED`, its account isn't topped up, and sessions don't raise it |
| D18 | This repo goes public at the end of Milestone 1, after a fresh secrets scan. `creative-lab` stays private for now (owner, 2026-11-21): its scan found no secrets, but its history holds images with no recorded source. Proof App and Nova Prism stay private |
| D19 | Testimonials and writing stay hidden until they're real. Neither blocks Milestone 1 |
| D20 | The owner doesn't review or merge PRs. A PR labelled `merge-when-green` merges itself once every check passes on its latest commit |
| D21 | Sessions run production themselves through the runbook: backup, rehearsal on a copy, migration, release, check. The owner keeps accounts, passwords and environment variables |
| D22 | A session asks the owner only about copy and voice, personal facts, money and accounts, visibility, and irreversible deletion outside the plan. It decides everything else and records it in the PR. Visible content stays until its replacement is live |
| D23 | A session with copy gets one review, on the finished pages, before it publishes. Nothing publishes without that "yes" |
| D24 | Sessions run one at a time, and each starts the next: S4 to S8 in Milestone 1, S13 to S23 in Milestone 3, and Milestone 4's from S24. The owner talks only to the current session. Exception (owner, 2026-12-14): S33, the site's blocks, runs beside the CMS admin redesign, which owns `cms/`. Milestone 5 runs as two parallel tracks, the editor and the library with publishing, each owning its files (owner, 2026-12-14; `cms-roadmap.md`) |

## Non-goals

A blog taxonomy, RSS, a pricing or services page, analytics, a newsletter, a new CMS, a new frontend framework, merging Creative-Lab's code into this repo, a 3D library on the hiring path, and AI video. In the CMS: AI assist, and more than one user, with roles or invitations (owner, 2026-12-14).

## Target structure

| Route | Contents |
| --- | --- |
| `/` | Hero with the photo, the five case studies as large cards, the four numbers, the three latest roles, contact. The Lab's exhibits on a belt of cards after the case studies (2026-12-20) |
| `/work` | Index of case studies |
| `/work/proof`, `/work/nova-prism`, `/work/norav` | Full case studies |
| `/about` | Bio, photo, full experience, tool stack, FAQ |
| `/contact` | Contact block |
| `/cv` | The CV PDF |
| `/lab` | Creative-Lab, served by rewrite from its own deployment |
| `/writing` | Hidden until a post is real |

Old URLs redirect: `/experience` and `/skills` to `/about`, `/automation` to `/`, and everything the four demos answered at (`/demos/*`, `/work/logistics`, `/work/ecommerce`, `/work/merch`, `/work/omnigrid`) to `/lab/`.

## Sessions

Each session is one branch and one PR, except S4, which needs two. A session's PR merges before the next one starts. The owner's attention goes to copy reviews and the few things only they can do, listed in the table below.

**Publishing happens throughout, not only at the end.** S1, S3, S4, S5 and S6 each end with a production publish, so the live site improves in steps, and a stalled session can't leave everything unpublished again.

### Milestone 1

| # | Prompt | Delivers | Starts after | Owner does |
| --- | --- | --- | --- | --- |
| S1 | `docs/archive/plan/prompts/S1-truth-patch.md` | Unsupported claims gone from the live site, Fendr added, CV at `/cv` | This plan merged | Approve and publish |
| S2 | `docs/archive/plan/prompts/S2-baseline-and-cleanup.md` | Lighthouse baseline, CI budgets, old plans archived, branch cleanup, runbook rehearsed | S1 | Approve the deletion list, decide 4 unmerged branches |
| S3 | `docs/archive/plan/prompts/S3-facts-and-content-model.md` | Profile facts source, case-study block, video support, production caught up | S2 | Run production catch-up |
| S4 | `docs/archive/plan/prompts/S4-deletion-and-speed.md` | Kit and unused blocks gone, Leaflet and motion off the landing page, prerendering | S3 | Nothing |
| S5 | `docs/archive/plan/prompts/S5-new-site-structure.md` | Home, Live demos, About, Contact, palette, new copy, redirects, share image | S4 | One copy review |
| S6 | `docs/archive/plan/prompts/S6-case-studies.md` | Proof App, Nova Prism and norav.dev with real footage | S5 | Record Proof App, one copy review |
| S7 | `docs/archive/plan/prompts/S7-creative-lab.md` | Exhibit audit, 8–10 exhibits, live at `/lab` | S6. In the `creative-lab` repo | Say yes to making `creative-lab` public |
| S8 | `docs/archive/plan/prompts/S8-launch.md` | Final checks, fresh secrets scan, repo public | S7, or S6 if S7 is cut | Set the API spending cap, say yes to going public |

S7 doesn't block S8. If it isn't ready, or the usage limit is short, launch without it, and `/lab` follows.

### Milestone 2

| # | Prompt | Delivers |
| --- | --- | --- |
| S9 | `docs/archive/plan/prompts/S9-lab-teaser.md` | Landing-page teaser, Lab catalog in the CMS, smaller Lab stylesheet |
| S10 | `docs/archive/plan/prompts/S10-cms-depth.md` | Revision restore, editable metadata |
| S11 | `docs/archive/plan/prompts/S11-media-and-motion.md` | Generated images from the brief, per-page OG images, motion polish |
| S12 | `docs/archive/plan/prompts/S12-extras.md` | Russian, testimonials, first post |

### Milestone 3

Planned on 2026-12-04. `docs/archive/plan/milestone-3.md` explains each idea and why it's in this order. Each session edits the next one's prompt in its own PR when what it found changes it.

| # | Prompt | Delivers | Starts after | Owner does |
| --- | --- | --- | --- | --- |
| S13 | `docs/archive/plan/prompts/S13-guardrails.md` | Node 26, a live LCP check, Lighthouse on four routes, room in the entry chunk, lazy-chunk budgets, confetti under reduced motion, dead CSS and the unused illustrations gone | This plan merged | Nothing |
| S14 | `docs/archive/plan/prompts/S14-motion-system.md` | Motion tokens, `Enhance`, `canRunHeavy()`, the reduced-motion policy, a dead-class test, the hero drawing | S13 | Nothing |
| S15 | `docs/archive/plan/prompts/S15-diagram-kit.md` | The diagram kit and the norav.dev publish-pipeline diagram, migration 0045, publish | S14 | One copy review |
| S16 | `docs/archive/plan/prompts/S16-queue-and-contract.md` | Proof App and Nova Prism diagrams, migration 0046, publish | S15 | One copy review |
| S17 | `docs/archive/plan/prompts/S17-lab-specimen.md` | The WebGL2 helper and a code-built 3D specimen on the Lab teaser, with a contour field as its fallback | S16 | Optionally, the Lab plate from `asset-prompts.md` |
| S18 | `docs/archive/plan/prompts/S18-home-index.md` | Mini schematics on case-study rows, real demo clips on demo rows | S17 | Nothing |
| S19 | `docs/archive/plan/prompts/S19-evidence-and-time.md` | Proof links on the impact numbers, the experience time axis, stack-to-role highlighting, migration 0047, publish | S18 | Nothing |
| S20 | `docs/archive/plan/prompts/S20-between-pages.md` | View transitions, a map on the 404 page, the contact block's time line, migration 0048, publish | S19 | One copy review |
| S21 | `docs/archive/plan/prompts/S21-covers-and-translations.md` | Post covers drawn from the post, one share-card renderer, a `release` warning when Russian lags English | S20 | Nothing |
| S22 | `docs/archive/plan/prompts/S22-demo-pages.md` | Blueprint placeholders, widgets mounted on visibility, `/work/proof` LCP, `/work/proof` in Lighthouse CI | S21 | Nothing |
| S23 | `docs/archive/plan/prompts/S23-terminal-sweep-close.md` | Terminal power-on and `pipeline`, six unused block types removed in two steps, a sweep at 320 px and under reduced motion, baselines, Milestone 3 closed | S22 | Nothing |

The owner's own track blocks none of these: the Lab plate, testimonials (D19), deleting the dumps on the Desktop, the deploy hook `release` reads (G2), and Vercel's Node setting if it ignores `engines` (G6).

**Milestone 3 rules.** Every Milestone 3 prompt inherits these on top of the session rules.

- **Static first.** Every visual is in the prerendered HTML in its final, readable state. Motion adds to it after hydration and never hides it first. The hero's text and the H1 don't move, because one of them is the LCP element. The impact numbers are final from the first frame.
- **Heavy after first paint.** Animation code, canvas, WebGL and video sit in their own chunks, loaded after `load`, on idle and on visibility, behind a static poster. They pause off screen and in a hidden tab.
- **One WebGL context per page,** none under reduced motion, Save-Data or on a low-end device.
- **No new runtime dependency.** WebGL is the site's own small helper. framer-motion stays only in the widgets that already use it, and three.js is About's badge alone, in a lazy chunk with its own limit (owner, 2026-12-19, who asked for React Bits' Lanyard as it is).
- **Labels come from copy.** A diagram, caption or label says only what published copy or `facts.md` says. A session that adds words gets one review before it publishes (G3).
- **Budgets hold.** The entry chunk keeps its budget, and from S13 each lazy chunk has its own.

### Milestone 4

Planned on 2026-12-13, after two grilling rounds with the owner. `milestone-4.md` explains each step and why it's in this order. S24's pick decides the look of everything after it, so each session edits the next one's prompt in its own PR when what it found changes it.

| # | Prompt | Delivers | Starts after | Owner does |
| --- | --- | --- | --- | --- |
| S24 | `docs/archive/plan/prompts/S24-comps.md` | Three first-screen comps of the home page in three directions, one of them light, on a branch that never merges; a docs PR records the pick in D5 | This plan merged | Picks a comp, says what to borrow, confirms the faces |
| S25 | `docs/archive/plan/prompts/S25-tokens-and-type.md` | The dead kit CSS deleted first, then the new palette, type and spacing in `packages/design-tokens`, fallback faces for the new faces, `DESIGN_SYSTEM.md` rewritten, the theme migration, publish | S24 | Nothing |
| S26 | `docs/archive/plan/prompts/S26-shell.md` | The page grid, nav, footer and terminal in the new system; the Lab teaser moves to the footer; the router stops resolving `site` as a page; migration, publish | S25 | Nothing |
| S27 | `prompts/S27-home-hero.md` | The hero with the photo, buttons and open-to-work status, within D11; migration, publish | S26 | Nothing |
| S28 | `prompts/S28-case-study-cards.md` | The three case studies as full-width cards with real screenshots and diagrams, through media fields; migration, publish | S27 | Optionally, Proof App screenshots |
| S29 | `prompts/S29-numbers-roles-contact.md` | The four numbers, the three latest roles, contact; the demos leave the home page for `/work`, with one line and a link left; migration, publish | S28 | One copy review |
| S30 | `prompts/S30-inner-pages.md` | `/work`, `/about`, `/contact` and `/writing` in the new system; migration and publish if content changes | S29 | One copy review, if there are new words |
| S31 | `prompts/S31-case-and-demo-pages.md` | The three case-study pages and the four demo pages, with blueprints that still match their widgets | S30 | Nothing |
| S32 | `prompts/S32-sweep-close.md` | Done, 2026-12-17: the sweep (norav#279) and the close, with the baselines in `.tasks/STATE.md` and the glyph buttons named. Milestone 4 is done | S31 | Approved the glyph names |
| S33 | No prompt: the owner's brief of 2026-12-14 | The CMS blocks the earlier sessions deleted, rebuilt in comp B and bolder, with schemas the admin edits, placed on the pages with real content; migration, publish. Runs beside the CMS admin redesign, which owns `cms/` | S31 | One copy review |

### Milestone 5

Planned on 2026-12-14, after the owner liked the CMS admin's redesign (PR #214) and asked for every improvement, every unfinished piece of logic and what the best CMSes have, all of it added. `cms-roadmap.md` holds the audit, the comparison, what isn't planned and why, the file ownership and the rules. The two tracks run at the same time, and each stage starts the next one in its own track.

| # | Prompt | Delivers | Starts after | Owner does |
| --- | --- | --- | --- | --- |
| A1 | `prompts/CMS-A1-editor-fixes.md` | The editor's broken paths fixed, in-app confirm and sign-in dialogs, accessibility, component and route tests | This plan merged | Nothing |
| A2 | `prompts/CMS-A2-field-kinds.md` | Rich text, link, date, colour, slug, tags, reference and gallery fields with rules; the Composer block | A1 | Nothing |
| A3 | `prompts/CMS-A3-editing-flow.md` | Autosave and recovery, drag and drop, duplicate, copy from EN, ⌘K palette and search, trash and undo | A2 | Nothing |
| A4 | `prompts/CMS-A4-live-preview.md` | Live preview beside the form, click-to-edit, device widths; the site may be framed by the CMS | A3 | Nothing |
| A5 | `prompts/CMS-A5-translations.md` | Translations screen, side-by-side editing, review status, posts and profile in Russian | A4 | Russian copy, if any is to publish |
| A6 | `prompts/CMS-A6-seo-structure.md` | Search and social previews, canonical, noindex, sitemap, redirects, navigation, page duplicate, templates and trash; migration | A5 | Nothing |
| B1 | `prompts/CMS-B1-publishing-safety.md` | Atomic publish with a lock, `withTransaction`, live-site status, drift and budget in the publish dialog, publish tests | This plan merged | Nothing |
| B2 | `prompts/CMS-B2-media.md` | Alt, caption and source per locale, focal point, tags, search, bulk actions, media trash, usage everywhere; migration | B1 | Nothing |
| B3 | `prompts/CMS-B3-versions-scheduling.md` | Compare and browse versions, copy into drafts, discard, per-page publish, unpublish, scheduled publishing, revisions for everything, export; migrations | B2 | Adds `CRON_SECRET`, confirms the deploy hook |
| B4 | `prompts/CMS-B4-security-audit.md` | Two-factor sign-in, sessions, password change, write limits, the admin's CSP, audit log screen | B3 | Adds the encryption key, turns two-factor on |
| B5 | `prompts/CMS-B5-dashboard-health.md` | The dashboard as the first screen, content health checks, budget trend | B4 | Nothing |

**Milestone 4 rules.** Every Milestone 4 prompt inherits these on top of the session rules and the Milestone 3 rules.

- **Look open, facts fixed.** The palette, faces and layout follow D5 once S24 records the pick. Facts, D2's H1 and D15's plain first person stay. New words are short, in English and Russian, traced to `facts.md` or published copy, with one review per session before they publish (D23).
- **The old template is the anti-reference.** No section repeats "mono label, huge black heading, hairline rows". Each session ends by reading `impeccable`'s critique and layout playbooks (`.claude/skills/impeccable/reference/`) against its pages. Its launcher isn't run: it downloads a binary.
- **Foundations first.** Tokens, then the shell, then sections. No section hardcodes a colour. A palette goes live only after every existing section has been checked under it locally.
- **Extend blocks, don't replace them.** A new field is optional with a default. A block the owner added is rebuilt in the new look and placed, not deleted because nothing places it (owner, 2026-12-14). A block type that has to go is soft-deleted and published first, and its code goes after.
- **Bolder, and more of it** (owner, 2026-12-14). Comp B stays, but the pages read as empty: larger visuals, real imagery, depth and motion, and more sections built from CMS blocks.
- **Code first, content after.** A merge renders the published content in the new look. The migration and the publish follow the deploy, and visible content stays until its replacement is live (D22).
- **Media.** Images use media fields with known dimensions. A first-screen image is same-origin. Library images are tested with fixtures.
- **Comps are throwaway.** S24's branch never merges. Only decisions and token values cross over.

## Operating instructions

**Sessions start each other (D24).** When a session's last stage is done, it starts the next with `start_session`, as the owner's standing instruction: `initiation: "user_asked"`, `context: "fresh"`, its own worktree, and one line: `Read docs/plan/prompts/S28-case-study-cards.md and follow it.` The app refuses a start on a turn that an automated event began, so the session leaves a card there instead, and one click starts it.

- **First check the limits** with `get_usage`. At 85% or more of the weekly limit, don't start. Say so, and say when it resets.
- **S7** runs with `cwd: ~/Desktop/projects/pet-pr/creative-lab`, the full path to its prompt, and `model: claude-sonnet-5-5`. The main checkout has to be on an up-to-date `main`, so pull it first. If the limits are short, S6 starts S8 and S7 waits.

**To start one by hand:** open a new session in the Claude app, on this project, with a worktree, and send that one line.

**Run one session at a time.** S4–S6 touch the same files, and the plan's usage limit is shared.

**If a session runs out of context or stops early,** open a new one with the same line. `.tasks/active/` and `.tasks/STATE.md` say where it got to.

**If the plan turns out to be wrong,** the session stops and reports. Changing a decision is the owner's call, and the session records it here in the same PR.

**If Milestone 1 is about to miss two weeks,** cut in this order: S7, then the Nor Events mention, then the norav.dev case study depth. Don't cut S1, S5 or S8.

## Session rules

Every prompt inherits these.

**A session does these without asking:** read code, run local checks and dev servers, make a branch, commit, push, open a PR, write tests, update `.tasks/`, run the publish runbook, and delete merged branches and its own finished worktrees.

**Merging (D20).**

- Open the PR with `gh pr create --label merge-when-green`, then turn Auto-fix on with `set_monitor`. The `Merge when green` job in `ci.yml` waits for every check, Vercel included, comments on the PR, and merges it two minutes later, pinned to that commit.
- End your turn after that. Don't watch CI. The comment and any failure both reach you through Auto-fix. If the comment says every check passed, you can merge straight away with the command below and carry on.
- A label runs no workflow: `ci.yml` listens to `pull_request` with its default types, and `labeled` isn't one. If a check of your own still has to finish before the merge, open the PR without the label, and once it's done add the label and rerun the merge job at once: `gh run rerun <run> --job <Merge when green job>`. Waiting after the label does nothing (S18, S26).
- Merging deploys. If the change only works after a production step, leave the label off. At that point in the order, read the checks and merge yourself: `gh pr merge --merge --match-head-commit <full sha>`.
- `main` is protected, admins included, so a merge past a red check is refused. Required: `ci`, `CMS and schema`, `Vercel – norav` and `Vercel – norav-cms`. No review is required, and a branch doesn't have to be up to date with `main`. Force-pushing or deleting `main` is refused too.

**When to ask (D22).** Only about copy and voice, personal facts, money and accounts, visibility, or irreversible deletion outside the plan.

- Everything else is yours to decide. Record it in the PR, and in the plan if it changes one.
- Anything visible on the live site stays until its replacement is live.
- Ask through the `grilling` skill (owner, 2026-11-21). Each round holds every question you can ask now, numbered, with a recommendation under each, worded so "yes" accepts it. A question that depends on an open answer waits for the next round. Keep working on whatever doesn't depend on the answers.
- Don't offer a "done" button for a command. Run it yourself.

**Approval gates. Stop and wait for the owner's "yes" before:**

| Gate | What |
| --- | --- |
| G1 | Merging a PR whose CI hasn't passed, or one another session opened |
| G2 | Production outside the runbook: accounts, passwords, environment variables, or a release whose dry run shows something nobody approved |
| G3 | Publishing new copy. One review, on the finished pages (D23) |
| G4 | Deleting anything outside the current diff, except merged branches and your own finished worktrees |
| G5 | Making a repo public, or changing a repo's visibility |
| G6 | Creating or changing accounts, projects, domains or paid services, except the Lab's Vercel project in S7 |
| G7 | Changing a decision in this plan |

**Hard limits:**

- Never read or print `.env*` files. Scripts may load them, as the runbook's do. Outside the repo, read only the paths the prompt names.
- Never enter passwords or keys. The owner signs in.
- Never record or screenshot production admin panels or real user data.
- Don't touch `feat/*` or `claude/*` branches you didn't create, unless they're merged.

**Skills:**

- Project skills live in `.claude/skills/`, in the main checkout only, because the folder is gitignored. Sessions in `.claude/worktrees/` still load them. A prompt's Reference section says which to use and when.
- `~/Desktop/projects/webapp/.claude/skills/SOURCES.md` records where each one came from, what to watch for, and what was left out and why.
- **This plan and the session's prompt win over any skill.** A skill's advice that conflicts with a decision here doesn't apply, and following it isn't a reason to add a dependency or widen the session.
- Since 2026-12-03 every session works through ECC: the `ecc@ecc` plugin and its rules in `.claude/rules/ecc/`. "ECC" in `CLAUDE.md` says which parts to use and where this plan overrides them.

**Every session keeps state** (owner, 2026-12-14: a simpler process):

- Before trusting anything in `STATE.md` or this plan, check it against the code and `https://cms.norav.dev/api/health`.
- At the end, one short note in `.tasks/done/<session>.md`: what changed, what was checked, what's left. A few lines.
- Update "Current focus" in `STATE.md` in a paragraph, and add to `RETRO.md` only a lesson that will bite again.
- These updates go in the same PR. `/ecc:learn-eval` is optional.

**Definition of done** (owner, 2026-12-14):

- `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`, `npm run size:check` and `npm run chunks:check` pass.
- If `cms/`, `db/` or `packages/content-schema/` changed, their tests and builds pass too.
- The changed pages were looked at in a browser at 1440 and 375 px, in English and Russian, with an empty console.
- `npm run motion:check` ran if motion changed, and a blueprint was measured at many widths only if that blueprint changed.
- The change renders correctly with the content that's published now.
- Every claim added traces to `facts.md` or to code that was read.
- The PR body has a Summary, Changes and Test plan, with only what was actually run ticked.
- The session's final message says what's done, what isn't, and what the owner must do next.

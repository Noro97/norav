# Approved facts

Every claim on the site, in the CMS, in the terminal's prompt and in page metadata comes from this file or from code a session has read. If a fact isn't here, ask the owner. Don't infer it.

The facts the site reads live in the CMS, in the Profile screen (`settings.profile`). Migration 0032 seeded them from this file. This file stays as the review record, so change it first and the Profile screen second.

## Identity

| Fact | Value |
| --- | --- |
| Name | Norayr Avetisyan |
| Headline | Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows. No level in it: the case studies show that. No React Native either, because no project uses it (owner, 2026-12-19) |
| Thesis (H1) | Interfaces at scale, and the systems under them. |
| Location | Yerevan, Armenia (UTC+4). Remote, EU/US overlap |
| Experience | 8+ years in JavaScript and TypeScript, since August 2018 |
| Email | noroavetisyan@gmail.com |
| Links | linkedin.com/in/norayravetisyan, github.com/Noro97, t.me/antarber, norav.dev |
| Availability | Open to fullstack roles at remote EU/US product companies |
| Education | BSc Computer Science, Armenian State University of Economics |
| Languages | Armenian (native), Russian (fluent), English (professional) |
| Site description | Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows. Interfaces at scale, and the systems under them. |

Phone numbers don't go on the site or in this repo.

## Experience

The main job comes first, then the rest from the newest. Every role says its format, and its load where it's known, so that overlapping dates read as they were (owner, 2026-12-19).

| Role | Company | Dates | Format and load |
| --- | --- | --- | --- |
| Full-stack & DevOps Engineer | Yerkir Real Estate | Dec 2025 – Present | Contract, full-time. The main job. A one-year contract at first, extended since (owner, 2026-12-23). It said Dec 2024 before the owner corrected it (2026-12-19) |
| Frontend Engineer | Fendr (via TIRSoft LLC) | Sep 2026 – Present | 6-month contract, part-time, remote |
| Fullstack Engineer | Nova Prism | Sep 2026 – Present | Freelance. Platform launched, now in support, ~10 h/week |
| Founder & Fullstack Engineer | Proof App | Nov 2025 – Jun 2026 | Own project, on pause |
| Lead Frontend Engineer (Fullstack Delivery) | Vizogen | Sep 2025 – Feb 2026 | Contract, part-time, remote |
| Core Frontend Engineer / UI Architect | MTS Web Services | Feb 2024 – Jun 2025 | Full-time, remote |
| Frontend Engineer | Appfox | Sep 2023 – Jan 2024 | Contract, remote. The title was Senior Frontend Engineer; the site and the CV leave the level out |
| Lead Frontend Developer | TIRSoft LLC | May 2020 – Sep 2023 | Yerevan |
| Frontend Developer | TIRSoft LLC | Aug 2018 – May 2020 | Yerevan |

TODO, for the owner to fill in:

- The load, full-time or part-time, at Appfox and TIRSoft.
- Nova Prism's role title. "Fullstack Engineer" stands in for it.
- Who makes Yerevan Hood with the owner, and what each does.

## Approved numbers

| Where | Claim |
| --- | --- |
| Fendr | A client's product, not public yet: its site says "Coming soon". Two web apps, the Partner Portal and the Admin Dashboard, in a Turborepo monorepo set up from scratch. Design system of 35 components and 35 patterns, each with stories that are also tests. Typed API clients generated from OpenAPI with Orval, 157 operations, every JSON answer checked against its schema. On 2026-12-28: 2,156 unit and component tests and 169 end-to-end ones, so the site says 2300+. Open tow requests are read again every ten seconds. The mobile app and the API are other people's work: no backend or CI/CD claims. Screenshots only from a copy with no server behind it, on made-up data, blurred (owner, 2026-12-28), and never the pages that show the platform's prices, limits or totals |
| Yerkir Real Estate | Team work. Three connected products for a real-estate agency in Yerevan, in production, in Armenian, Russian and English: the public site at yerkir-real.com (Next.js 16, React 19), a staff CRM being ported from Create React App to Vite, React 19 and Tailwind 4, and a Django REST API with Celery, RabbitMQ and a Bitrix24 sync (deals every 2 minutes, estate changes every 15, an alert after an hour without a successful sync). A CI gate (flake8, ruff, mypy, Django's system check, a migration check, the tests) before the testing server; production deployed by hand from main; deploys that leave the servers without GitHub credentials; containers behind Cloudflare; nightly backups with an automatic restore check, 30 days kept, and email alerts. The owner led the Bitrix24 sync, the backend's tests and checks, the deploys, backups and alerts, the site's move to Next 16 and the CRM's port (owner, 2026-12-14). Backend on 2026-12-14: 619 tests in 68 files, 41 models, 32 migrations; the site gives 600+ tests. No commit counts, and no claim of off-site backups. Never on the site or in this repo: the server provider, firewall or SSH details, the deploy user, container, service or secret names, the storage endpoint, incident history, customer data, the client's commit messages |
| Proof App | The timeline gives it one line: founder and only engineer, took it to a closed beta, on pause. No case study or page, and no other section uses it as the example (owner, 2026-12-19). Not on the CV (owner, 2026-12-20). Built as the only engineer, taken to a closed beta. 40+ Postgres tables with row-level security, 70+ migrations, 16 Edge Functions, 3 pgmq job queues. One Gemini 2.5 Flash pass judges reps, form and liveness. 20-level XP economy. Telegram Stars payments, TON wallet connection |
| Vizogen | Multi-tenant AI SaaS module, 500+ enterprise users. Designed schemas, row-level security and REST contracts. LCP 4.1s to 1.3s. Integration defects down 80%. Unit-test coverage 22% to 78% in three months. Rolled out team-wide AI-assisted workflows with Cursor and custom MCP servers |
| MTS Web Services | Design system of 200+ components, used by 15+ teams in a 10M+ MAU ecosystem. Time-to-market down 25%. 3–5 fewer release blockers per sprint across 8 micro-frontend verticals. Visual regression bugs down 60% across 180+ components |
| Appfox | High-load iGaming portal at 50K+ concurrent sessions with zero state-desync incidents. WebSocket routing in a Node.js BFF. 4 payment and KYC providers behind one typed API layer with idempotency keys. Bundle size down 62%. Median time-to-root-cause 2 hours to 25 minutes |
| TIRSoft | 8+ SaaS products. API latency down 40% with Apollo GraphQL batching. LCP down 68% (3.5s to 1.1s) on 3 flagship products. Bootstrap two weeks to three days. Mentored 5 developers, 2 promoted |
| Nova Prism | Freelance work, launched, now in support (owner, 2026-12-19). Trading platform of 4 apps in a monorepo. Fastify and Socket.IO API, trading engine, price feeds, OpenAPI-validated contracts, Drizzle on SQLite, React and Astro front ends, Docker, 58 test files. 70 REST operations in the contract, each registered and called in a test, and 25 typed Socket.IO events (recounted 2026-11-10) |
| norav.dev | A personal project, labelled as one (owner, 2026-12-19). Custom CMS on Next.js and raw PostgreSQL. Recount migrations and API routes from the code at publish time. On 2026-12-23: 92 migrations, 63 CMS API routes, 3,381 automated tests and schema checks (1,836 site, 895 CMS, 650 schema). The site and the CV give floors that stay true as these grow: 90+ migrations, 60+ API routes, and on the site 3000+ tests; no count of block types |
| Nor Events | In development. NestJS, Neon Postgres with pgvector, Drizzle, Better Auth, Inngest. Not on the CV: Yerevan Hood has its place (owner, 2026-12-20) |
| Yerevan Hood | The owner's own mini-startup with friends, in spare time (owner, 2026-12-19), so nothing says it's one person's work. A browser game, in code since June 2026 (every commit is the owner's), live at yerevan-hood.vercel.app, code public at github.com/Noro97/yerevan-hood. A 2D beat-'em-up set in Kond, Yerevan, on PixiJS 8 as plain ES modules with no build step. Three chapters, nine waves, three bosses; six modes (story, 2P co-op, 1v1 duel, Night Yard, Boss Rush, Dojo); three fighters; Armenian, Russian and English. Required wording: "AI-generated art (Google's image model), all sound synthesized in the browser, desktop with keyboard or gamepad". No audio file in the repository. On 2026-12-14: 24 unit-test files and three seeded bot playthroughs checked against recorded digests. Never "hand-painted", and the phone pads aren't mentioned (owner, 2026-12-16) |

Re-verify code-derived numbers before publishing them, because they change.

## Do not use

These appear in older content and don't have evidence behind them. They must not return.

| Claim | Why |
| --- | --- |
| 98.4% verification confidence | Nothing in the Proof App repo supports it |
| 92% test coverage, 27 migrations (Proof App) | The repo has no test files and 70+ migrations |
| "In production" or "Shipped" for Proof App | It reached a closed beta and is described that way |
| TON payments, Web3 (TON), blockchain-integrated unlocks | Only wallet connection exists. There's no transaction code, and badge minting is off |
| Feb 2026 – Present for Proof App | Dates are Nov 2025 – Jun 2026 |
| Staff, in any title or target | Not claimed |
| Frontend-focused fullstack engineer, Senior Frontend Engineer / UI Architect | Replaced by the headline above |
| BlazeIT | The employer is MTS Web Services |
| Production-ready n8n, Make, Zapier, LangChain, "Vibe Coding" | Not claimed |
| 6+ years, 7+ years, six companies | Use 8+ years. Don't count companies |
| 42 KB bundle, sub-millisecond | Dropped in the September review |

## The Lab

The Lab's exhibits are experiments. Don't present them as shipped client or employer work. The four live demos the site had, NexusRoute, OmniGrid, FilterGraph and MerchForge, are gone (owner, 2026-12-20): don't name them in copy.

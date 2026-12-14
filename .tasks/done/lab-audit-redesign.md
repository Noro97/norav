# The Lab in the site's design

**Status:** done, 2026-12-14. The Lab PR is merged; its deploy waits for Vercel's daily limit.

**What changed.**
- **Audit.** The Lab and its ten public exhibits were audited at 1440 and 375 px. The findings and decisions are in `docs/plan/lab.md`.
- **Redesign.** It is in creative-lab PR [#4](https://github.com/Noro97/creative-lab/pull/4):
  - the site's tokens, faces, header and footer
  - poster cards
  - the CMS's approved lines
  - exhibits sized under the header
  - legal full screen
  - the globe repainted
  - React in its own chunk
  - the favicon and OG card
  - dead shell code deleted
  - `pnpm posters`
- **This repo.** `docs/plan/lab.md` (how the Lab is built, published and checked, and the audit), a `/ru/lab` → `/lab/` redirect, and the doc listed in `docs/plan/README.md`.
- **merge-when-green.** It now ignores a Vercel status that failed only because the Hobby plan's daily deployment limit was reached ("Deployment rate limited"); ci and cms still have to pass. GitHub's branch protection on `main` also requires both Vercel checks, which only the owner can change.

**Checked.**
- creative-lab: `pnpm lint`, `typecheck`, `test`, `build`, `build:lab`, `check:lab`. The index and every exhibit were looked at in the public build at 1440 and 375 px, with no errors in the console, and a React review was done.
- Here: the session's checks.

**Left.**
- The owner approved the heading "How it's built" later the same day. After the Lab's deploy, check `norav.dev/lab/` on desktop and phone, the favicon and the OG card.
- Web3 has no line in the CMS; the owner approved one later the same day.
- One library warning stays in the console: `THREE.Clock` inside @react-three/fiber (thermal).

**Follow-up, same day.** creative-lab PR [#5](https://github.com/Noro97/creative-lab/pull/5): legal's header and status line and axiom's controls fit from 375 to 1600 px (legal's Tokens and privacy buttons were off-screen up to 1023 px), axiom's deck keeps updating after a resize, and avatar, globe and tactile-glitch close without Pixi's BindGroup warnings. Checked with creative-lab's checks and in the public build at 375 to 1600 px.

**Plan, same day.** A grilling session with the owner settled how each Lab project becomes finished and useful. The plan is in `docs/plan/lab.md`, "The plan"; the briefs, the status table and the inventory are in the Lab repo. Done along the way:
- creative-lab #6 removed tactile-glitch's made-up studio from the live Lab.
- norav #230 and creative-lab #7 stopped session branches from deploying to Vercel.

Left: the owner opens the creative-lab folder in Claude Desktop so Lab sessions can run in parallel. The work pages (a Yerkir case, and screenshots and links for every case) went to their own session.

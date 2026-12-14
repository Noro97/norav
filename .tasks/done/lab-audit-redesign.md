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
- The heading "How it's built" waits for the owner's yes (G3); the published "System Architecture Highlights" stays until then. After the Lab's deploy, check `norav.dev/lab/` on desktop and phone, the favicon and the OG card.
- Web3 has no approved line in the CMS.
- Two library warnings stay in the console.
- legal's status line and axiom's controls are tight on phones.

# The Lab in the site's design

**Status:** built, waiting for the owner, 2026-12-14.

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

**Checked.**
- creative-lab: `pnpm lint`, `typecheck`, `test`, `build`, `build:lab`, `check:lab`. The index and every exhibit were looked at in the public build at 1440 and 375 px, with no errors in the console, and a React review was done.
- Here: the session's checks.

**Left.**
- PR #4 waits for the owner's yes on the heading "How it's built" (G3) before it merges and deploys. After the deploy, check `norav.dev/lab/` on desktop and phone, the favicon and the OG card.
- Web3 has no approved line in the CMS.
- Two library warnings stay in the console.
- legal's status line and axiom's controls are tight on phones.

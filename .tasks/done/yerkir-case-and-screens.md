# Yerkir case and the screens (2026-12-14)

**What changed.**
- `/work/yerkir` is the fourth case study: the public site, the staff CRM and the Django REST API with a Bitrix24 sync. It comes from migration 0061 in English and Russian. Yerkir leads the case lists on `/` and `/work`, and `/work` says "Four products, four demos."
- Every case has desktop and phone screen pairs: 1440×900 and 375×812, taken at 2x.
  - Yerkir: home, search and an estate page.
  - norav.dev: home, the editor and a comparison.
  - Nova Prism: landing, trading and dashboard from a local run, plus a 15 s walkthrough clip.
- From md up, `figureSpans.ts` sets a desktop shot and its phone shot side by side, at 9 and 3 columns. A clip keeps its poster's shape.
- About has:
  - the Yerkir role;
  - the new skills, with "Infrastructure, DevOps and testing";
  - a FAQ sentence.
- The CV now comes from `docs/cv/cv.html` through `npm run cv:build`, which refuses a second page or a phone number.
- `facts.md` has the role and the numbers, counted in the backend on 2026-12-14. D3 allows four cases.
- The content budget is 116 KB raw and 34 KB gzip.
- Merged as PR #235 (80c3e2b). Vercel refused that deploy: the account hit its daily deployment limit at 16:42 UTC. So version 48 is **not** published yet, and production is still at version 47 with 60 migrations.

**Checked.**
- tsc, lint, the site's tests (1511), the CMS's (574) and the schema's (410), build, size and chunks.
- Security and React reviews by agents, with their fixes folded in.
- A rehearsal on a production copy at 17:15 UTC: 0061 applied, and the dry run showed 464 changes against version 47, all where expected.
- The owner reviewed the finished pages and the CV before the publish.

**Left.**
- Once a deploy of main that includes 80c3e2b succeeds, run the runbook from step 1: a fresh backup, the rehearsal, `db migrate`, a dry run compared with UUIDs masked, release of version 48, the live check and the snapshot PR. Read Vercel's status on main's head commit first. Publishing before that deploy would show version 48 on the old build: the screens 404, and the pairs fall back to thirds.
- Yerkir CRM shots wait for the owner's `make db-pull` of the anonymized testing copy.
- The Proof App footage waits for the owner's recording (`docs/plan/proof-shot-list.md`).
- The snapshot is 105 KB raw in Russian. The next growth should load each page's copy with its page.

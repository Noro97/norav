# Six exhibits leave the Lab for good

**Status:** 2026-12-20. The owner pointed at six cards and asked for them to be deleted everywhere, with their code. Released as version 74.

**Changed.**
- Bottleneck Globe (`globe`), AXIOM//GRID (`axiom`), Voice State Cloud (`avatar`), Organic Pattern, Black Hole and Cyber City. 13 exhibits stay.
- Migration 0086 (PR #325) moves their rows and pages to the CMS Trash.
- Here: `vercel.json` sends the six addresses to `/lab/`, their nine posters are gone, only Voice Booth's frame may use the microphone, and the tests take their samples from exhibits that stay.
- In creative-lab (#42): the six packages, briefs, posters, catalog entries and stories, and the five dependencies only the globe used.

**Checked.** The site's, the CMS's and the schema's tests, type checks, lint, build, and the size, chunk and prerender checks. The migration and the release were rehearsed on a copy of production, and production's dry run matched it, checksum and all. In creative-lab, every check in a clean checkout.

**Left.** Git history still has the code, and the published versions before 74 still have the copy: restoring one would show the six with no picture and no exhibit. The rows and pages sit in the CMS Trash. `site-built` ran the main checkout's old `dist` until the session entered the worktree: read `/content-version.json` first.

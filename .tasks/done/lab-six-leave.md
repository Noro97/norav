# Six exhibits leave the Lab for good

**Status:** 2026-12-20. The owner pointed at six cards and asked for them to be deleted everywhere, with their code. Released as version 74.

**Changed.**
- Bottleneck Globe (`globe`), AXIOM//GRID (`axiom`), Voice State Cloud (`avatar`), Organic Pattern, Black Hole and Cyber City. 13 exhibits stay.
- Migration 0086 (PR #325) moves their rows and pages to the CMS Trash.
- Migration 0087 deletes those twelve from the Trash, which the owner confirmed the same day: six pages with their one section each, six rows, and three Russian reviews. The four pages and four rows that were in the Trash before stay there. It publishes nothing, so version 74 is still the live one.
- Here: `vercel.json` sends the six addresses to `/lab/`, their nine posters are gone, only Voice Booth's frame may use the microphone, and the tests take their samples from exhibits that stay.
- In creative-lab (#42): the six packages, briefs, posters, catalog entries and stories, and the five dependencies only the globe used.

**Checked.** The site's, the CMS's and the schema's tests, type checks, lint, build, and the size, chunk and prerender checks. The migration and the release were rehearsed on a copy of production, and production's dry run matched it, checksum and all. 0087 was rehearsed the same way: only those rows changed, and the dry run had no changes against version 74. In creative-lab, every check in a clean checkout. Live after both deploys: `/lab` at 1440 and 375 px, the six redirects, and six of the exhibits that stay, with an empty console.

**Left.** Git history still has the code, and the published versions before 74 still have the copy: restoring one would show the six with no picture and no exhibit. `preview_start` served the main checkout's old `dist` even from the worktree, so the pages were checked with a one-off script on `scripts/devtools.mjs`: read `/content-version.json` before trusting a look.

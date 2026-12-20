# Contact loses its three tiles

**Status:** 2026-12-20. The owner asked to take the section off altogether. Merging changes nothing on the site: the section goes when migration 0083 is applied and released.

**Changed.** Migration 0083 puts the `bento_grid` with the anchor `reach` in the Trash: open roles, UTC+4, three languages. The block type stays, since About uses it. Contact is now the coral contact block and the footer. The contact block still says the roles, the time zone and the overlapping hours; the languages are on About.

**Checked.** The schema tests with a new block for 0083, the site's and the CMS's tests, type check, lint, build, and the size, chunk and prerender checks. `/contact` at 1440 and 375 px in both languages with an empty console, built from the committed snapshots with the section taken out.

**Left.** The runbook: backup, rehearsal, migration, release, and the pull request with the new snapshots.

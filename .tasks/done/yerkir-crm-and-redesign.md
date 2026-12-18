# The Yerkir case: the new CRM and the redesigned home page

**Status:** 2026-12-18, live as version 65.

**Changed.**
- Migration 0077 adds two pairs of captures to `work/yerkir` in both languages: the redesigned home page and the new CRM's list of apartments.
- The rows of the CRM's table are smeared in the picture itself (the owner's call, D3).
- A case study can hold 10 figures, up from 8.
- These two pairs make the case's carousel five slides.

**Released.** Production's dry run matched the rehearsal: 8 changes and the same checksum. Version 65, 77 migrations.

**Checked.** The live page in English and Russian at 1440 and 375 px: five slides, every picture loads, no sideways scroll, an empty console.

**Good to know.** A local build bakes the published content only with `CMS_URL` set. With `VITE_CMS_URL` alone it keeps the committed snapshots.

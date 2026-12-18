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

## Later the same day: only the new design

The owner asked why the old screenshots were still there. 0077 had added the new pairs after the old ones; the owner had expected a replacement.

- Migration 0078, live as version 66: the case keeps the two new pairs, and Yerkir's cards (home and Work) and its picture in Work's gallery show the new home page.
- The old files stay in `public/assets/case-studies/yerkir/`, because restoring an earlier version needs them.
- Russian rows hold their words by place and mostly no picture's address. The first draft matched by address and would have left the old Russian captions under the new pictures; the rehearsal's "Russian may be behind English" showed it.
- The carousel's screens use `overflow: clip`: a hidden box can still be scrolled from code, which left a slide halfway.
- If Yerkir's new search or estate page is ready, they can be shot and added.

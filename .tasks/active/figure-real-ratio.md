# Case-study figures reserve their real ratio

**Status:** in progress, 2026-12-04.

**Origin:** the Tech debt register in `.tasks/STATE.md`: "Case-study figures reserve a 16:9 frame (9:16 for portrait) until the file arrives, then take its own ratio, so a 16:10 still moves what's below it by about 70px, off screen." Started from another session, worked through ECC.

## What's being done

- Version 35's four case-study figures are site paths in `public/assets/case-studies/`, not library items. Two of the stills are 16:10 (1600x1000), so publish carrying the library's width and height can't fix the live pages alone.
- Library files: publish copies the media row's width and height onto the figure. The fields are `.optional()` with no default, so today's published output doesn't change.
- Site files: the site reads the size of each file in `public/assets/case-studies/` and looks it up by path.
- The figure reserves `auto w / h` from the first paint, and keeps the 16:9 or 9:16 frame when the size is unknown.

## How it'll be verified

- Tests first: schema, the CMS function that fills the sizes, the site's size lookup and `CaseStudy`.
- `npm ci`, then the site's `tsc`, lint, test, build, `size:check` and `prerender:check`. The CMS and `content-schema` tests and builds.
- `site-built` at desktop and 375 px: `/work/norav` and `/work/nova-prism` with an empty console, and the figure's box measured before and after its image loads.

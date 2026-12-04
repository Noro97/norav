# Case-study figures hold their file's own frame

**Status:** done, 2026-12-04. Nothing ran on production, and version 35 publishes exactly as before.

**Origin:** the Tech debt register in `.tasks/STATE.md`: "Case-study figures reserve a 16:9 frame (9:16 for portrait) until the file arrives, then take its own ratio, so a 16:10 still moves what's below it by about 70px, off screen." Started from another session. Worked through ECC: `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review`, `ecc:security-reviewer`, then `/ecc:learn-eval`.

## What was wrong

`CaseStudy`'s figure reserved `aspect-ratio: auto 16 / 9` (or `9 / 16`) and took the file's own ratio once it loaded. Two of version 35's four stills are 16:10 (1600x1000), so the text below them moved when they arrived: 80 px at 1440 px wide, measured. The brief suggested publish carry the library item's width and height. Version 35's figures are all site paths in `public/assets/case-studies/`, not library items, so that alone would have changed nothing on the live pages.

## What changed

- **Schema.** The `case_study` figure gained `width` and `height`: positive whole numbers, `.optional()` with no default. A figure without them parses and publishes as before. The form has no input for them.
- **Publish.** `cms/src/lib/figure-sizes.ts`, new: `withFigureSizes` copies a library file's measured size onto its figure, and drops a stored size it can't vouch for. `buildPublication` runs it after validation and before `withMedia`, while a figure still names its file by id. The media query also reads `width` and `height`.
- **Upload.** `inspectFile` reads the size through sharp's `autoOrient`, so a phone photo stored on its side is measured the way the browser draws it.
- **Site files.** `scripts/image-sizes.mjs` reads the size from each WebP or PNG header in `public/assets/case-studies/` and writes `src/content/image-sizes.json`. `npm run images:sizes` runs it. A test fails when the committed file differs from the folder, and the script refuses a JPEG or any file it can't read.
- **Site.** `src/content/figure-frame.ts`, new: `figureFrame` takes the published size, else the measured one by path, else 16:9 or 9:16. `CaseStudy` writes it to the image as `width`, `height` and `style="aspect-ratio: auto W / H"`. The two `[aspect-ratio:…]` classes are gone.

## Decided without asking (D22)

- **Two sources of sizes.** The library at publish, and the site's own measurement for its own files. The snapshot is baked byte for byte (`content:check`), so the site's sizes live in their own committed file rather than in the snapshot.
- **The library is the only source at publish.** A size stored with a figure is dropped, and replaced only by the library's. An editor can't type a wrong frame, and a restored version can't carry a stale one.
- **No JPEG on the site.** Its header holds the size as stored, not as shown after EXIF orientation. The script refuses one instead of guessing. sharp handles orientation at upload, and the site has no sharp.
- **Only `public/assets/case-studies/`.** That's where every figure's file lives today. A site file anywhere else keeps the 16:9 or 9:16 frame.
- **`auto` stays in the ratio.** A file that turns out to differ from its recorded size still shows at its own ratio once it loads.
- **The site checks the numbers again.** It doesn't validate the snapshot, and the numbers go into a style, so anything but a positive whole number falls back.
- **Video left alone.** `VideoPlayer` keeps its fixed frame, which its poster already matches.
- **No migration.** Library rows measured before this change keep the size they were stored with, which ignored orientation. No live figure uses one.

## TDD evidence

| Stage | Commit | Evidence |
| --- | --- | --- |
| RED | `e257b95` | The schema, `figure-sizes`, `figure-frame`, `image-sizes` and `CaseStudy` tests, failing on the missing fields and modules |
| GREEN | `5736287` | All of them passing, with publish, the script and the component wired |
| Review fixes | `72794d3`, `0c7328e` | The publish integration test was red with the `withFigureSizes` call removed and green with it. `autoOrient` and the whole-number check each started from a failing test |

## Review

- **`ecc:planner`:** look sizes up with `hasOwnProperty`, drop JPEG, add a publish test on PGlite, measure uploads as shown, leave `VideoPlayer` alone. All applied.
- **`/ecc:react-review`:** nothing CRITICAL or HIGH, and no hydration risk, since `figureFrame` is a pure function of the snapshot and a static file. Two LOWs, both left: `figureFrame` also runs for a video figure, where its result goes unused, which costs one lookup; and `VideoPlayer`'s poster keeps its fixed frame, as decided.
- **`ecc:security-reviewer`:** nothing above LOW. Applied: the site's whole-number check, and a comment. Left: an upper bound on the schema's numbers, since only publish writes them, from the library.
- **`/ecc:code-review`:** one LOW, a named step in `buildPublication`. Applied.

## What `/ecc:learn-eval` kept

- **`CLAUDE.md`:** hold a file back before calling anything that happens while it loads fixed. Promoted on its third time in `RETRO.md`.
- **`RETRO.md`:** four lessons. Localhost hides loading faults, pointing at the rule. A brief's route can miss what's published. A field publish adds must be in the schema. A summary isn't a source.
- **`RETRO.md` Tool notes:** measuring a pre-load frame with a port that never answers, and PGlite tests needing their own pages.
- **`STATE.md`:** the decision, and the Tech debt entry removed.
- **No skill:** the method fits a tool note. Nothing about the owner was new for the auto-memory.

## How it was verified

- **Site, on Node 26.11.1 after `npm ci`** (CI runs Node 20): `npx tsc --noEmit`, `npm run lint`, `npm test` (65 files, 472 tests on the last commit), `npm run build`, `npm run size:check` (JS 322.0 of 323.0 KB, unchanged) and `npm run prerender:check` (26 routes, 0 problems).
- **CMS:** `typecheck`, `test` (165 tests) and `build`. **`db`:** 240 tests. **`content-schema`:** its tests.
- **Prerendered HTML:** `/work/norav`, `/work/nova-prism` and `/ru/work/norav` carry `width="1600" height="1000" style="aspect-ratio:auto 1600 / 1000"` (and 889, 901 for the other stills).
- **`site-built`, measured before and after each image loaded:**
  - at 375 px, the norav figure's box is 205.1 px tall both times;
  - at 1440 px, a copy of the figure pointed at a port that accepts and never answers holds 801 px, the loaded figure 801 px. The same copy with `main`'s classes held 721 px, so the old shift was 80 px.
  - The console was empty on `/work/norav`, `/work/nova-prism` and `/ru/work/norav`, at desktop and 375 px.
- **Production:** `curl https://cms.norav.dev/api/health` returned ok, version 35, 43 migrations. The change renders with that content, since its figures are site files measured in `image-sizes.json`.

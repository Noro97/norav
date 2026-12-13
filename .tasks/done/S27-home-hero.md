# S27: The hero

**Status:** done, 2026-12-13. PR #205 (the code, merged as 8439a66), version 43 on production with no migration, then the snapshot PR from `claude/s27-snapshot`
**Origin:** `docs/plan/prompts/S27-home-hero.md`, Milestone 4 (`docs/plan/milestone-4.md`), D5 (comp B), D11, D14
**Branch:** `claude/s27-home-hero-14a4d3`, from `main` at cdec3bd (#203 merged, version 42)

## What's being done

1. **Measure first.** Lighthouse, mobile preset, median of 3, on `/` and `/ru/`, on `site-built` and live, with the LCP element named.
2. **A `photo` field on `hero`:** optional, a path in the site's own folder (a first-screen image is same-origin, so a library file is refused), defaulting to the `/about` file. The box sizes the picture, so it needs no width or height; the default has a 360 px copy, named in a fixed `srcset` that a test checks against both files' real widths.
3. **The hero as comp B draws it,** on `PageGrid`: the name large in the display face, the role and the open-to-work line beside the photo on a phone, the H1 thesis, the line of proof, two buttons in a new `type-button` role. The photo bleeds off the right edge and runs under the fixed nav from 640 px, and sits in the grid beside the role below that. Prerendered in its final state; nothing above the fold starts at `opacity: 0`.
4. **The photo never ahead of the H1 on a phone:** it asks at low priority, so Lighthouse's simulation never counts it toward a text LCP, and a phone gets a 360 px copy.
5. **The drawing leaves the hero.** Comp B puts the portrait where S14's "Systems under the interface" stood, so its component, motion module, tests and chunk rule go with this diff.
6. **The owner's G4 answer** (2026-12-13): the Lab's old home-page form stays; the Lab is a later track of its own. Recorded in `STATE.md`.

## How it's verified

- Tests first: the schema's `photo` field, `type-button` in the tokens, the eyebrow's name and role, the photo's sources, the hero's markup.
- `tsc`, lint, the site's, CMS's and schema tests, the build, `size:check`, `chunks:check`, `prerender:check`.
- Lighthouse before and after, on `site-built`, with the photo held back and with the faces held back, naming the LCP element.
- `motion:check` on `/` and `/ru/`, plain and with `--hold-ms 3000`, at every width.
- Screenshots on `site-built` at 1920, 1440, 1024, 640, 375 and 320 px in both languages: no sideways scroll, an empty console.
- After the deploy, `measure:live`.

## Log

- **Before.** `main` at cdec3bd, built with version 42: entry JS 103.5 KB gzip (1,122 B left), CSS 16.8 KB gzip (237 B left), content 18.9 KB gzip (6,082 B left). Lighthouse 13 mobile, median of 3, `cms.norav.dev` blocked: on `site-built`, `/` 0.78 s (777, 779, 783) and `/ru/` 0.79 s (788, 789, 790), CLS 0, performance 100, 300 and 368 KB; live, `/` 0.98 s (978, 984, 1003) and `/ru/` 1.00 s (953, 996, 1013). The LCP element on all four is the line of proof under the H1 (`p.mt-8`, 371 × 195 at 412 px), not the H1: STATE's "the H1 is the LCP" was out of date.
- **The photo field.** `photo` on `hero`, `localized: false`, a media control: '' means the default, and a value has to be one leading slash and no whitespace or backslash anywhere. The TypeScript review found that the first rule alone let `/<tab>/example.com/x` through, which a browser reads as `//example.com/x`, since it drops tabs and line breaks before parsing a URL. A test now refuses those, and every path the rule accepts resolves on norav.dev.
- **The entry.** `heroPhoto` first read `image-sizes.json` for the photo's size and copies, which put the whole file in the entry: 462 bytes of gzip left. The box sizes the picture, so the default's `srcset` is one constant, and the image-sizes changes went back to `main`'s.
- **The stylesheet.** The hero's layout as a dozen responsive utilities left 84 bytes; as `.hero` and `.hero-photo` in `src/index.css`, 167. Then a build with no CSS change read 151: a lesson in `RETRO.md` quoted three classes, and Tailwind scans tracked Markdown. `@source not` for `.tasks/` and `docs/` dropped 51 rules no code used, to 788 left; the rule for a hero with no name (below) took 19, to 769. Each dropped class was checked against the code: the hits were CSS variables and a method name.
- **Layout at tablet widths.** At 640 and 834 px the paragraph ran over the face; the words take seven columns from 640 px and the crop sits at 30 % 18 %. Checked at 1440, 1024, 834, 768, 640, 412, 375 and 320 px in both languages: no sideways scroll, the name unhyphenated at 320 px in Russian, the 360 px copy chosen on a phone.
- **Reviews.** React: no critical or high finding; the buttons sent every `/` path to the router, so `/cv` would draw NotFound. `SiteLink` now holds the proof links' rule for both, tested with `/cv`, `/lab/` and `//host`; an empty role draws nothing. Code review: approve, with three low notes; of those, an eyebrow without " · " left an empty band beside the photo on a phone, so the photo now takes the first row when there is no name (checked at 375 px with the name removed), and STATE's Milestone 3 summary now says the drawing is gone. TypeScript: the path hole above, and `splitEyebrow` missing a separator with non-breaking spaces, now split at `\s+·\s+`. Craft floor: the role line above the H1 is the person's details beside the portrait, as comp B draws it, not a kicker.
- **After, locally.** Lighthouse 13 mobile, median of 3: `/` 0.78 s (752, 779, 780), `/ru/` 0.80 s (787, 795, 798), CLS 0 and 0.004, performance 100, LCP element the line of proof (`p.col-span-12`, 371 × 144). Desktop preset: `/` 0.60 s, `/ru/` 0.69 s, CLS 0, LCP element the portrait. Entry JS 901 bytes of gzip left, CSS 769, content 6,082.
- **Held back.** `motion:check` on `/` and `/ru/`, plain, `--hold-ms 3000`, and with the portrait held 3 s: 16 views each, no failure. With the portrait held, the LCP waits for it from 1024 px and stays the paragraph on a phone. With the faces held, at 412 px too: 20 views, no failure; `/ru/` at 412 px moves 0.007 when they land, the Russian paragraph wrapping to five lines in Sofia Sans and six in the fallback.
- **Every route.** `motion:check` plain on the other 24 routes after the stylesheet change: 192 views, no failure, the largest moves the font-swap wraps S25 recorded (the post at 320 px, 0.023). On the final build, `/` and `/ru/` plain again: 16 views, 0.0006 at most.
- **The Lab.** The owner's answer to G4, relayed by the starting session: the Lab is a later track, and its old home-page form stays. Recorded in `STATE.md`.
- **Production.** After the merge: the main checkout fast-forwarded to 8439a66, and a backup was taken at version 42. The dry run read 2 changes, the hero's `photo` in `en` and `ru`, filled from its default, and nothing else. There was no rehearsal, since no migration ran. Version 43 was released with checksum `4de724dc…`; health reads 51 migrations and version 43, and so does the manifest. On norav.dev, `/` at 1024 px shows the full portrait and `/ru/` at 375 px the 360 px copy, with no console error and no sideways scroll. The backup went to the Trash.
- **Live after.** `measure:live`, median of 5: `/` 0.99 s and `/ru/` 0.97 s, first byte 93 and 92 ms (before: 0.98 and 1.00 with Lighthouse's median of 3; S26's `measure:live`: 1.00 and 0.99).

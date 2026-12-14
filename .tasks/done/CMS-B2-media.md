# CMS B2: the media library

**Status:** 2026-12-14.

**Changed.**
- A file has a name and, per language, alt text and a caption. It also has a source and licence (D12), tags, a focal point, and for a video, a poster from the library. Migration 0057 adds these and moves each old alt, which was always the file's name, into the name.
- The drawer edits all of it. It shows the type, size, upload date, dimensions and every place the file is used. Saves are checked by version. Words typed during a save, a reload or a replace are kept.
- The library searches names, alt text, captions and tags on the server. It filters by kind and tag, sorts by date, name or size, and pages past 200.
- Select ticks files to tag, download or move to the trash. Uploads queue with progress and a retry per file.
- The trash keeps a file for 30 days and can restore it. After that, the sweep purges it once none of the last 10 publications names it. "Delete for good" asks first when drafts still use the file.
- "Unused" lists files nothing uses and moves them to the trash in one step.
- Replace keeps every reference and asks with A1's confirm. The old bytes stay in the trash as an earlier version. The entry is locked for the swap, and a picture some video uses as its poster can only be replaced with a picture.
- Usage now covers pages' share images, the settings and video posters. A poster in the trash leaves the video without one; it doesn't block the publish.
- Publish adds `<key>Focus` beside a library image that has a focal point. In Lab entries it fills an empty poster from the video's library poster.
- Where the content gives a library image no alt of its own, publish adds the library's alt beside it (`<key>Alt`) in that language. An alt the content has, even an empty decorative one, stays.
- An image with no alt in a language it's shown in is a warning in the publish dialog, never a block.
- The site crops with the focus as `object-position`; no focus means the centre.
- The post editor's image alt is now the library's real alt.
- `import:media` runs again: an undefined name stopped it on `main`. It now records the original path as the file's source.

**Checked.**
- CMS typecheck, tests (374) and build. `npm --prefix db test` (371).
- The site's tsc, lint, tests (1413), build, `size:check`, `chunks:check` and `prerender:check`.
- `dev:local` at 1440 and 375 px, in the shared notes folder under `cms-b2-screens`:
  - the library;
  - the drawer: focal point and crops, words, tags and use;
  - bulk select and the tag dialog;
  - the trash and "Unused";
  - the publish dialog's alt warning;
  - the upload queue with a refused file.
- The console held the favicon 404 and the 422 from the upload refused on purpose.
- Found while doing so:
  - ticks made before a re-render lost all but one;
  - the bulk bar's icon buttons had no names on a phone, and its close button wrapped;
  - the drawer's trash label had a double gap.
- Security, React and code reviews; their findings are fixed, except those under Left. From the code review:
  - posters count as usage;
  - library alt goes into the publication where the content has none;
  - search no longer matches the random storage address;
  - the tag filter uses its index;
  - deletes and the sweep read the publications once;
  - a page past the end still has a count.

**Production.** By the runbook:
- backup `~/Desktop/norav-content-2026-12-14-b2.dump`;
- rehearsal on a restored copy:
  - the 23 library alts were all file names;
  - 0057 moved 23 names and 21 sources;
  - dry run: 0 changes, with v47's checksum;
- 0057 on production before the merge, since the library reads the new columns.

**Left.**
- Captions are stored and searchable; the site doesn't show them yet.
- Share crops are drawn for PNG, JPEG and GIF only.
- Replace resets the focal point.
- The poster fill applies to Lab entries only, because case-study figures require their image.
- No Composer focus or Trash link yet: A2 and A3 haven't merged.
- The post editor inserts the English alt in both languages (`components/posts`, Track A).
- Of the filled `<key>Alt` values, only the share image's is read by the site so far (`og:image:alt`). Lab posters and post covers carry theirs for Track A's renderers to show.
- `unusedFiles()` runs on every list read, which is fine at this size.
- `import:media` repoints the hero's photo to a library URL, and the hero has refused library files since comp B. A local import therefore leaves a publish problem.
- An image `sharp` can't read is stored with no size instead of being refused.
- Delete the backup once production is checked.

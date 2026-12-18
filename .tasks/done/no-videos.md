# No videos on the site, and no gallery on Work, 2026-12-18

The owner asked for both, with screenshots of "Screens from the work." and the two clips in the Nova Prism case.

- **Videos:** the player, the hover clips on the demos' rows and tiles and on the Lab's cards, their files, and `npm run record:demos` are gone. A demo keeps its still (`demoStills.ts`). The CMS has no field for a video in a case study or a Lab row. The case study skips a figure that still names one, so a version restored from before 67 shows none either.
- **Gallery:** migration 0079 puts Work's gallery in the Trash and takes the two clips off Nova Prism in both languages. The block type stays.
- **Kept:** the media library still takes a video, and production's holds two that nothing places. The old posters stay, for restored versions.
- **Checked:** the schema, CMS and site tests; `/`, `/work`, `/work/nova-prism` and `/lab` at 1440 and 375 px, English and Russian; the release rehearsed on a copy of production.
- **Released** as version 67 on 2026-12-18; the dry run matched the rehearsal's checksum.
- **A trap:** `preview_start` with `site-built` serves the main checkout's `dist`, not the worktree's. From a worktree, `npm run preview -- --port 4174`.
- **Next:** the owner picks a new layout for the project page (three mockups sent), and that is its own PR.

# The Lab takes the place of the four demos

**Status:** 2026-12-20, in two pull requests. The owner asked for NexusRoute, OmniGrid, FilterGraph and MerchForge to go for good with their code, and for the Lab's exhibits on the home page in their place, close to Hero 3 on 21st.dev and a little more beautiful.

**Changed, first pull request.**
- A new block, `lab_carousel`: the Creative Lab logo, a title, a line and a button over a belt of tilted cards that moves by itself, one for each exhibit (`LabCarousel.tsx`, `src/motion/lazy/lab-belt.ts`).
- Migration 0088: the section stands on the home page after the case studies, in the words the footer's Lab card already had. The line to the demos, the list of them on `/work` and every mention of them go, and the four `demos/<name>` pages go to the CMS Trash.

**Changed, second pull request.**
- The demos' code is gone: the widgets, blueprints, stills and map picture, eight block types, their strings in both languages, the terminal's four folders, and Leaflet, framer-motion, TanStack Query, TanStack Table and canvas-confetti. The stylesheet is 1.6 KB of gzip lighter.
- `/demos/*`, `/ru/demos/*` and the older `/work/logistics`, `/work/ecommerce`, `/work/merch`, `/work/omnigrid` lead to `/lab/`.
- Proof's demo block stays. No page places it.
- Migration 0089 moves what a database built from the migrations alone still has of the demos to its Trash. Publish refuses a section whose type is gone. In production it changes nothing.

**Released.** Version 75, with migration 0088, after a rehearsal on a copy whose dry run matched production's.

**Checked.** Both migrations by a test, and 0088 twice over a copy of production. The section on the built page in a real Chrome: pulled, thrown, pressed, tabbed to and touched, at 1440, 768 and 375 px, in both languages, with and without reduced motion. `/work` at 1440 and 375 px in both languages. The usual checks.

**Left for the owner.**
- Four unused pictures of the demos are still in the CMS library (`bento nexusroute`, `bento merchforge`, `bento filtergraph`, `bento omnigrid`), and an older list of the demos from the home page is still in the Trash.

**Russian lines.** The owner approved a Russian line for each of the 13 cards (2026-12-20). Migration 0091 writes them, in place of three that described older exhibits and where ten had none. On a copy of production the dry run showed those 13 changes and no others, and production's matched it to the checksum. Released as version 76. The longest fits its card from 320 to 1920 px, with 36 px to spare on the lowest screen tried (1366 × 640).

**Out of the Trash.** The owner said to delete the four pages for good. Migration 0090 does it, with their eight sections, the list of them from `/work`, and their translations and reviews. On a copy of production it removed those rows and no others, and the dry run found no change on the site. Published versions are never rewritten, so version 74 and older still hold the demos' words in the CMS History.

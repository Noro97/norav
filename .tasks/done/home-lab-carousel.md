# The Lab takes the place of the four demos

**Status:** 2026-12-20, in two pull requests. The owner asked for NexusRoute, OmniGrid, FilterGraph and MerchForge to go for good with their code, and for the Lab's exhibits on the home page in their place, close to Hero 3 on 21st.dev and a little more beautiful.

**Changed, first pull request.**
- A new block, `lab_carousel`: the Creative Lab logo, a title, a line and a button over a belt of tilted cards that moves by itself, one for each exhibit (`LabCarousel.tsx`, `src/motion/lazy/lab-belt.ts`).
- Migration 0088: the section stands on the home page after the case studies, in the words the footer's Lab card already had. The line to the demos, the list of them on `/work` and every mention of them go, and the four `demos/<name>` pages go to the CMS Trash.

**Checked.** The migration twice over a copy of production, and by a test. The section on the built page in a real Chrome: pulled, thrown, pressed, tabbed to and touched, at 1440, 768 and 375 px, in both languages, with and without reduced motion. The usual checks.

**Left.** The release (version 75), then the second pull request: the demos' code, strings, pictures, libraries and redirects. Ten of the exhibits' card lines have no Russian yet, so a Russian reader sees those in English on hover; a draft waits for the owner.

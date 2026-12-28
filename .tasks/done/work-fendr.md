# Fendr joins the Work section

**Status:** 2026-12-28. The owner asked for Fendr among the work, second after Yerkir, with five desktop and five phone screens. They saw the page and its screens in both languages, asked for the data on the screens to be blurred, and said yes to publishing, with the client's permission. Released as version 95.

**Changed.**
- Migration 0111: the page `/work/fendr` in English and Russian, its place in the case lists on `/` and `/work`, "Five projects." in `/work`'s intro.
- The counts the site already gave for Fendr: 35 patterns, not 24, and 2300+ tests in place of 47 test files. The CV says the same.
- D3 and `facts.md`: five cases, what Fendr's screens may show and what they never show.

**How the screens were made.** From a copy of the code with its remote removed, no server behind it and made-up people. Names, numbers, addresses, dates and prices are blurred in the page before the shot, so nothing sharp is in the files or in this repository's history.

**Checked.** Schema tests with a block for 0111, the site's and the CMS's tests, type check, lint, build, sizes, chunks, prerender, and the pages at 1440 and 375 px in both languages. A security review of the migration found the CV's old counts and three small things, all fixed. The rehearsal and the production dry run matched but for the new ids: 44 changes.

**Good to know.** The CMS's dashboard test "asks to sign in when Try again is pressed" failed once on CI and passed on a rerun; it depends on the order of two requests.

**Left.** A real phone has not been tried by a session.

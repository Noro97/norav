# The language switch keeps the reader's place

**Status:** 2026-12-20. The owner asked whether the full load on a language switch is right. It is, and stays: each language is a page of its own, prerendered, and a reader downloads only theirs. What it got wrong was the place: the other language opened at its top, even from the switch in the footer.

**Changed.**
- A small script at the end of every page (`src/lib/keep-place.ts`, written in by `vite-keep-place-plugin.ts`) leaves the section and how far down it the reader is, and the next page starts there. Pixels wouldn't do: the Russian pages are longer. It runs before the entry, so the page doesn't open at its top and jump, and the switch works before hydration. The entry didn't grow.
- The script reads sessionStorage only when the reader came from the same page in the other language. Reading it on every load held up the first paint on CI's runner, by about 40 ms in Lighthouse's estimate, and failed the PR's first run. The Mac showed nothing.
- The same script adds a speculation rule once the page has loaded and is idle. It asks for the other language's page while its switch is pointed at or pressed. Chrome and Edge read it; elsewhere the switch works as before.
- The rule was in `index.html` at first, and CI failed on its slower machines. On sixteen of GitHub's machines, 96 runs of `/ru/` each, 46% of the runs went over 900 ms with the rule in the markup and 17% with it added after the load. The same page without any of this, measured twice, gave 22% and 12%.

**Checked.** On `site-built`, 29 switches at 1440 px and 375 px, from the menu and the footer, both ways, on home, About, Work, two case studies, Contact and the post. A switch at the top of a page stays at the top, and a Lab page still leads to the top of `/ru`. The section is always the same, and the footer's switch stays within 12 px. At 375 px on home and `/work` the reader lands up to 4% of a section off, likely because the card stack changes height after the place is set. In a clean Chrome all six pages pointed at came from the prefetch, 2 to 7 ms to the first byte on localhost. In the owner's Chrome some did and some didn't: Chrome decides that itself, and without it the switch works as before. Back and reload return the reader where they were. Type check, lint, the site's 1,757 tests, the build, the size, chunk and prerender checks; the last now fails a page without the script.

**Good to know.** In the app's built-in browser, Back from an ordinary link opens the page at its top too. Chrome doesn't.

**Left.** `/ru/` without this change already goes over its 900 ms in about one run in six on GitHub's machines, and `main` failed the same check earlier on 2026-12-20 (`/work/norav`, 908 ms). The limits were set on 2026-12-05 and 2026-12-08, from medians near 800.

**Not done.** A tool chosen on About (`?tool=`) isn't carried to the other language, as before.

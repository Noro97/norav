# Retrospective log

Lessons for this repository. Read after `STATE.md` every session. Newest first. Append, and never delete.

## Lessons

### 2026-12-21: A script that corrects the scroll must turn the browser's scroll anchoring off

Chrome moves the scroll by itself when content above the reader changes height, but not every time: a change of `min-height` around the text it holds on to stops it, for one. A script that restores the place from a ResizeObserver ran first and Chrome corrected the same change after it, so one spot in sixteen landed 50 px off the other way. While a script holds the place, `overflow-anchor: none` on `<html>`. And measure a place in pixels, at several depths: "4% of a section" hid 100 px, since the card stack is 3,000 px tall.

### 2026-12-21: A page's head carried the stylesheet of every page

Since 2026-12-08 each text page held the whole 94 KB stylesheet in its head, so every section the CMS got back made every page's first layout longer, and by 19 December `/ru/` sat at its 900 ms on CI's slow machines. Its head now carries only the rules its markup uses, about half. A class that appears only after the app starts has no rule until the whole file is on, which is why the app waits for that file. Before blaming the runners, look up the history: Lighthouse's own numbers by date said the pages grew, not that the machines got slower.

### 2026-12-20: What a page does before its first paint shows on CI's slower machines only

Two small things held up the first paint: a read of sessionStorage on every load, and a speculation rule in the markup. Lighthouse on the Mac read the same with them and without. GitHub hands out machines of very different speed, so one comparison on a few fast ones "proved" the first fix was enough, and CI failed again on a slow one. Compare on many machines at once: a throwaway `claude/…` branch whose workflow runs a matrix of 16, swaps the page's variants in turns, includes the unchanged page twice to show the noise, and counts the runs over the limit. Work that can wait goes after `load`, in `requestIdleCallback`.

### 2026-12-20: Pulling the main checkout doesn't install what the merge added

The owner's dev server runs from the main checkout. Sessions fast-forward it after a merge, but nobody installed `three` there after About's badge needed it, so `/about` showed Vite's error screen while norav.dev was fine. After the fast-forward, if `package-lock.json` changed, stop the `site` server, run `npm install --no-save` in the main checkout and start it again. When the owner reports an error on a page, look at their local server as well as at the live site.

### 2026-12-19: A `lazy` without a catch blanks the page after a deploy

A deploy removes the old build's files, so an open tab gets 404 for any chunk it hasn't fetched yet. `lazy` throws that failure, and with no boundary above it React unmounts the whole site. A new `lazy` goes through `preloadable`, or falls back to nothing if it is decoration. A fresh tab never shows this: to see it, swap the build under an open one.

### 2026-12-14: A build skipped by Vercel's ignored build step still counts as a deployment

The Hobby team hit 100 deployments a day with 14 session PRs open: every push to one deploys a preview of the site and of the CMS. Vercel's "ignored build step" doesn't help, because a deployment it cancels still counts toward the limit. What cuts the count is not starting the deployment: `git.deploymentEnabled` with `"claude/**": false` in each project's `vercel.json`. Session PRs then have no Vercel preview or status, which is why those checks can't be required on `main`.

### 2026-12-14: Two CMS dev servers on one Mac sign each other out

A3 and B3 ran `dev:local` at the same time, on :3310 and :3300. A cookie belongs to the host, not the port, so each login replaced the other's `norav_cms_session` and the other server's next request answered 401. Moving one server to `127.0.0.1` does not help: `requireUser` compares the Origin's host with `request.url`, which Next dev reports as `localhost` whatever `-H` says, so a login from `127.0.0.1` answers 403. When two sessions both need a signed-in admin, take turns, and say so to the other session before starting a server.

### 2026-12-14: Vercel's daily limit stops every merge while its checks are required

On the Hobby plan Vercel refuses a preview after 100 deployments a day and marks its status failed with "Deployment rate limited". `main`'s branch protection listed "Vercel – norav" and "Vercel – norav-cms" as required, and protection applies to admins, so no PR could merge, `merge-when-green` included, until the limit reset. `merge-when-green` now leaves out a status whose description says "rate limited", reading it from the commit's statuses because the rollup has no descriptions. With the owner's yes, the two Vercel checks were taken off the required list; `ci` and "CMS and schema" still guard `main`. When the limit hits, check the status description before reading the failure as the change's.

### 2026-12-14: One run in fifteen read a text LCP as a later paint

CI's Lighthouse failed LCP on single runs of 2.5–3.0 s, with the FCP steady at about 0.82 s and nothing in the breakdown, requests or long tasks to explain it. Two CMS-only PRs stopped on it. Lighthouse 13.6 used the FCP's graph for a text LCP only when the trace's two timestamps were equal. Chrome sometimes stamps the FCP 1 µs early, and then the simulation counted every request that finished before the paint, which on localhost is all of them. The four slow runs among 60 were exactly the four with that gap. Moving one trace event by 1 µs reproduced 3004 ms, and Lighthouse 13.8 fixed it upstream. When one run of three jumps while its FCP holds, compare `observedFirstContentfulPaintTs` with `observedLargestContentfulPaintTs` and read the Lantern branch they select. Before working around a pinned tool, read its changelog since the pin.

### 2026-12-14: A worktree finds packages CI never installs

A1's first jsdom component tests passed on the Mac and failed on CI: `zod` could not be resolved from `packages/content-schema/src`. The CMS links that package from `../packages`, and zod is only its peer. On the Mac the lookup climbed out of the worktree to the main checkout's `node_modules`, so hiding the worktree's own copy proved nothing. CI's CMS job installs only `db/` and `cms/`. `resolve.dedupe: ['zod']` in `cms/vitest.config.ts` fixed it. To check a change to how `cms/` resolves its packages, extract `git archive HEAD` into the scratchpad, run `npm ci` in its `cms/`, and run CI's commands there.

### 2026-12-14: A row that breaks by the sum of its labels moves when the face lands

S31 moved the demos' chips from mono into the text face, as D5 asks, and Lighthouse read a CLS of 0.014 on `/work/proof`, where it had read 0.0001. At 412 px the first three activity chips sum to 321 px in Sofia, exactly the row's width, and 334 px in the fallback face, so the third chip changed rows when Sofia arrived. Mono had hidden it: JetBrains Mono and the system monospace share one advance. Nothing in the session's own checks could see it. The blueprint measure compares held and live after the faces load, and `motion:check`'s default widths skip 412 and 640, where the rows broke. Laying each stage out with every `.woff2` refused, and again with the faces, found it, plus a second case in Russian at 640 px and a NexusRoute label 62 px wide in Sofia, 63 in the fallback, in a cell 62 px wide. A wrapping row whose breaks depend on its labels' widths, or a label in a box its own width, moves with the face by construction. Give it cells wider than the widest label in either face, or keep it on one line. When text leaves mono, lay it out in the fallback at the widths phones use. The rule is in `CLAUDE.md`, beside the font-swap one.

### 2026-12-13: Taking over the browser's jump to a fragment means taking all of it

A section has no `id`, so S30 had the router land on the section a link's fragment names. The first version did it for a link to another page and left a link to the page the reader is on to the browser, as before; but the browser has nothing to jump to, so that link changed the address and stayed put. Both reviewers found it, and no published link hits it yet. When the site takes over something the browser does for one case, list every case the browser handled, same page and other page, link and address bar, and test each.

### 2026-12-13: `lang` goes on the words in that language, not on their container

An English post on a Russian page keeps its English words until it's translated. The post page put `lang="en"` on the whole `<article>`, so a screen reader read the Russian way back, date and «мин» in an English voice. The new `/writing` card first did the same on its `<li>`. Both now mark the title, the excerpt and the body, and the page's own words inherit the page's language. Mark the smallest element that holds the other language.

### 2026-12-13: A date the prerender formats names its time zone

`postDate` called `toLocaleDateString` with no `timeZone`. The build formats in the runner's zone, UTC on CI, and the browser in the reader's, so a post published at 21:00 UTC shows one day on the prerendered page and the next in Yerevan, and React drops the section with a hydration error. No post is published, so no check could show it; the React review found it. It reads in UTC now, tested under `TZ=Asia/Yerevan`. S29's clock was the same lesson from the other side: the Mac sits in one zone, and that hides what changes across zones. It is now a rule in `CLAUDE.md`.

### 2026-12-13: A box held for text that arrives later is measured with the longest real text

The contact clock's line sat in a box one line tall from 640 px, sized before S29. In comp B's mono and in the new half-width column, it wrapped once hydration filled in the comparison, which moved `/contact`'s first screen. The Mac's own time zone, Yerevan, gives the shortest phrase, "the same as yours", so no screenshot showed it. The React review asked about it, and Chrome's `Emulation.setTimezoneOverride` showed it: a half-hour zone gives "7 hours 30 minutes ahead of you". Measuring three zones (−3:30, −8, +5:30) at nine widths in both languages found the line wrapping at 1024–1280 px and, in Russian, below 375 px. When a box is reserved for text that arrives after hydration, list the longest string each input can produce, here the reader's zone, and measure that at every width. (S30 made the time-zone half a rule in `CLAUDE.md`.)

### 2026-12-13: Two builds that share `node_modules` share the prerender's cache

The before-and-after scratch copies link to the worktree's `node_modules`. Two of their builds ran at once, and one copy's prerendered HTML met the other copy's bundle, so React threw #418 on a page that was fine. `scripts/prerender.mjs` writes its server bundle to `node_modules/.cache/prerender/`, and that cache path is shared through the symlink. Built one at a time, the error was gone. Build scratch copies one after another, or give each copy its own `node_modules`.

### 2026-12-13: `useBlock` gives content links the page's language, not settings

The Russian home page's "Весь опыт" went to English `/about` until S29: `curl norav.dev/ru/` showed `href="/about"`. `useBlock` resolves every content key ending in `href`, but `experience` keeps its link in `settings.linkHref`, which nothing resolved. `resolveLink` is exported now, and the roles call it. Publish doesn't check settings either, so the admin's save is the only gate on such a link. A link an editor types belongs in content. If it has to be a setting, it goes through `resolveLink` and `linkTarget`.

### 2026-12-13: A flex row puts a wrapped label's icon at the far edge

`ArrowLink` started as `inline-flex` with the label and the arrow as two items. In Russian at 375 px the label wrapped, and the arrow sat alone at the right edge, centred on two lines. As an inline link with the arrow after a no-break space, the arrow follows the last word. A trailing icon on text that can wrap stays inline. A flex row only suits a label that can't wrap.

### 2026-12-13: An overlap belongs on the pair, not on the thing that moves

Comp B's card lifts its panel over the picture's lower edge with a negative top margin, and S28 first put that margin on `.work-card-panel` alone. Both reviewers found the case the screenshots couldn't show: a published page with no picture and no diagram draws no band, so its panel would rise 48 to 120 px over the heading or the card above, and its stretched link would take clicks there. The margin now sits on `.work-card-band + .work-card-panel`. A rule that places one box against another is written on the pair, so it goes away with the other box; and a test that a box is absent doesn't prove what moves into its place.

### 2026-12-13: Two copies of a drawing for two widths are both in the DOM

The Proof card draws its diagram twice, a labelled drawing from 768 px and a wordless one below, one of them `display: none`. S18's hover motion finds every `svg[data-schematic]`, so it ran the packet through the hidden one too. `run` now skips an SVG whose `checkVisibility()` is false, which jsdom lacks, so the tests stub it. Anything that queries the page by a data attribute has to expect a hidden twin wherever a component swaps markup at a breakpoint.

### 2026-12-13: A component that adds `max-w-full` overrides the caller's limit

The Proof card's diagram came out 1,290 × 854 at 1440 px though the call said `max-w-[44rem]`: `Drawing` appends `h-auto max-w-full` to the class it's given, and Tailwind emits `max-w-full` after the arbitrary value, so it won. A wrapper with the limit and `w-full` on the drawing gave 1,290 × 573. When a kit component sets a utility of its own, the caller sizes it from outside, not with a competing utility on the same element.

### 2026-12-13: `vite preview --outDir` takes a path inside the repo

A scratch build served with `vite preview --outDir /private/tmp/...` failed with ENOENT on `.../private/tmp/.../404.html`: the project's preview plugin joins `outDir` to the repo root, so an absolute path is read as relative. A symlink under `node_modules/.cache/` pointing at the scratch `dist`, passed as a relative path, works. The before-and-after Lighthouse runs in S28 used that.

### 2026-12-13: Tailwind read the notes, and the notes cost the stylesheet 637 bytes

The stylesheet lost 20 bytes of room between two builds of S27 that changed no CSS. A lesson just written in this file had quoted three responsive classes in backticks, and Tailwind 4's automatic source detection scans every file git tracks, Markdown included, so it made a rule for each. Every past session's notes and plans did the same: excluding `.tasks/` and `docs/` with `@source not` took the stylesheet from 151 bytes of gzip left to 788, 51 rules that no code used, and made none appear. The `@source` lines have to follow the `@import`s: placed between two of them, they stopped the tokens' import loading and the build quietly dropped every theme utility (16.8 KB of CSS became 11.6). When a budget moves without a CSS change, diff the selectors of the two builds' stylesheets before looking at the change.

### 2026-12-13: CI's gzip gap grows with the file

STATE said CI's gzip reads about 150 bytes more than a Mac's, and S27 planned the stylesheet against that, which left it no room. CI's log for `main` at cdec3bd read the entry 118 bytes over the Mac's figure and the stylesheet 20 over (1,004 and 217 bytes left, against 1,122 and 237). The gap is a share of the file, about 0.12 %, so the 17 KB stylesheet loses about 20 bytes and the 104 KB entry about 120 to 150. Read both lines of the last CI run on `main` (`gh run view <id> --log | grep '\[size\]'`) before planning a budget.

### 2026-12-13: Three rules cost the stylesheet less than a dozen responsive utilities

The hero's first build had 84 bytes of stylesheet gzip left. Its layout was twelve one-off classes like `sm:inset-y-0`, `lg:w-[min(50vw,760px)]` and `lg:min-h-[min(100svh,940px)]`, each a selector and a media wrapper of its own. Moving them into `.hero` and `.hero-photo` in `src/index.css`, one rule per width, left 167, and shortened the class strings in the entry script too. When the stylesheet is at its budget, a one-off layout goes in a few component rules; colour and type stay on the tokens' utilities. To find the cost, build with and without a rule and gzip at level 9, as `size:check` does: the per-rule deltas add up where a diff of the whole file can't say which rule paid.

### 2026-12-13: A JSON the first page imports is entry bytes, and a test can read the files instead

`heroPhoto` first looked its sizes and copies up in `image-sizes.json`, which put the whole file in the entry, about 200 bytes of gzip, to find two numbers. The box sizes the picture, so it needed no `width` or `height`, and the default's `srcset` is one constant. A test reads both files' real widths with `imageSize` from `scripts/image-sizes.mjs`, so the constant can't drift from the files. The source map named the cost; the JSON itself has no mappings, so its bytes are attributed to the module before it (`hero-photo.ts` read 476 raw bytes for one string).

### 2026-12-13: The hydration test must use the path the prerender writes

The hydration test opened `/ru/` with `data-prerendered="/ru/"`, but the prerender writes `/ru`, and `main.tsx` compares the path without its trailing slash. So the test's Russian page skipped hydration, `createRoot` drew it again, and the server's nodes were replaced without any error to read. Copy the attribute from `scripts/prerender.mjs`, and check `fromServer.isConnected` after hydration, which fails when the page was drawn again.

### 2026-12-13: Words over a bleeding photo need checking at a tablet's width

The hero's words take eight columns from 640 px in comp B, and at 640 and 834 px the paragraph ran over the face. Comp B was drawn at 1440, 1024, 375 and 320. Seven columns, and the photo's crop moved to 30 % so the face sits right of them where the box is narrower than the picture, cleared it at every width. A layout that puts text over a picture is checked at 640, 768 and 834 px too, where a box is often taller than the picture's ratio and `object-fit: cover` crops its sides.

### 2026-12-13: A label added after CI started still merges nothing, the second time

S26 opened PR #202 without the label to finish `motion:check`, added the label when it passed, and waited twenty minutes for a merge that the job, already finished, couldn't do. S18 recorded the same on PR #181. It's now a rule under "Merging (D20)" in `docs/plan/README.md`: add the label and rerun the merge job in the same step.

### 2026-12-13: Read a comp's numbers from its CSS box, not from the notes about it

S25's notes and the S26 prompt said comp B's content runs to 1440 px. Comp B's CSS says the page does: `.wrap` is `max-width: 1440px` on a border-box with the gutter as padding, so the content is 1,280 px from 1,600 px up. A 1440 px content box would have widened every section at 1920 px, which the comp never does. When a session turns a comp into tokens, it reads the comp's own rule for each layout number (`git show <comp ref>:public/comps/...`) and states the box model it assumed.

### 2026-12-13: An item placed by grid lines keeps its DOM place in the tab order

The Lab card sits top right of the footer from 1280 px by `xl:col-start-9 xl:row-start-1`, but its block came after the terminal's button in the DOM, so Tab went button, Lab, against the eye, and on a phone the terminal opened under the Lab card, away from the button. Both came from one choice, the block's position on the `site` page, which a migration sets. Placing an item by grid lines needs the DOM order checked at each breakpoint where the placement changes, and that order is decided where the content's order is: here 0051's position and which block draws the button.

### 2026-12-13: A conditional element under a ref leaves an effect that read it once without it

`useRouterLinks(ref)` reads `ref.current` in an effect whose dependencies don't change when the element mounts. Wrapping the `<footer ref>` itself in a condition meant that after a client-side 404 the footer came back with no listeners. Keep the element mounted and hide it (`hidden`), or make the effect depend on what mounts it.

### 2026-12-13: Tool notes from S26

- To see a migration's effect on the site before production, apply it to a copy of the baked snapshot: a short script moves the rows in `src/content/snapshot.*.json` in a scratch copy of the worktree, then build and serve that copy on its own port.
- `motion:check` on 26 routes, three ways (plain, `--hold-ms 3000`, `--hold sofia --hold-ms 3000`), is 624 rows. Three runs in parallel on halves of the work took about an hour.
- A test that only holds once a release is live can be written red first: copy the new snapshots aside, `git checkout origin/main -- src/content/snapshot.*.json`, run it, and copy them back.
- A full-page capture (`captureBeyondViewport`) of a scrolled page draws fixed elements, and the skip link parked above the viewport, in the middle of the image. It isn't a bug on the page.

### 2026-12-13: A condensed face needs a fallback for machines without a condensed local font

The display fallback named Arial Narrow and Liberation Sans Narrow. The Mac has the first, so every local check passed. GitHub's Ubuntu runner has neither, nor do most Android phones or Windows without Office. Lighthouse in CI read CLS 0.096 on `/ru/`, and its filmstrip showed the hero's heading in a full-width system face, broken mid-word. A second fallback scales a bold every platform has to the condensed face's line lengths (66 %). To catch this locally, lay the page out with only the second fallback. And when CI's Lighthouse moves, read the filmstrip in the report before guessing: `screenshot-thumbnails` in each `lhr-*.json` is a base64 JPEG per frame. The 2026-12-11 lesson was the same gap on a phone, so this is now a rule under "Commands" in `CLAUDE.md`.

### 2026-12-13: One word in another script fetches that script's whole face

An English page drew one Russian word, the footer's "Русский", and that was enough to fetch the Cyrillic file of whatever face the link was set in. With Inter that was 8 KB of one weight. With a variable Sofia Sans it was 25 KB of every weight, enough to push `/about`'s photo past Lighthouse's floor. After changing faces, list the font requests of an English page and a Russian one (`list_network_requests` with `resourceTypes: ["font"]`) and ask why each is there.

### 2026-12-13: A measure in `ch` changes width when the face swaps

`max-w-[60ch]` is sixty of the face's "0", and the "0" of a metric-matched fallback is narrower: 14 % for Sofia Sans Extra Condensed at 800, 8 % for Sofia Sans at 400. While the fallback stood in, every measure shrank, the lines wrapped elsewhere, and when the face landed they moved. No `size-adjust` could fix the Russian hero heading, because the box itself was changing. Converting each measure to em at the web face's ratio (`ch × 0.58` for Sofia Sans) fixed `/` at 412 px from 0.042 to nothing. Measures are in em now; "Typography" in `docs/DESIGN_SYSTEM.md` has the ratios.

### 2026-12-13: Size fallbacks against the pages, not only the strings

The first pass matched each face's width on every heading and paragraph of the snapshot, and the held run still moved boxes. The second pass laid each route's first screen out in the web faces and again in the fallbacks alone, at 320, 375 and 412 px, compared every box, and stepped each size through a range: Cyrillic text moved from 98.8 % to 96.2 % and Latin display at 800 from 78.7 % to 80.2 %, and the pages with a box that moves went from 16 to 10 of 78. What's left is one paragraph each whose last word lands on the other side of a wrap at any single size. A plain run on localhost shows the swap too, at about 45 ms on `/` and `/about/` at 1024 px, so "localhost serves the font before the first paint" isn't true for these faces.

### 2026-12-13: A hook's fallback colour is what the prerender paints

`useThemeColor` read `getComputedStyle` in the browser and returned its hard-coded fallback on the server, which has no document. While the fallback matched the published palette nobody saw it. Once S25 moved the fallbacks to comp B ahead of the publish, the server rendered coral where the browser read green, and hydration keeps the server's attribute. The prerender now hands the snapshot's tokens to `readToken` before each page. Any value the server computes without the browser has to come from the snapshot, not from a constant.

### 2026-12-13: Tool notes from S25

- To build a variant while a check reads `dist`, copy the worktree to the scratchpad without `node_modules`, `dist` and `.git`, link `node_modules` back, and build and serve it on its own port. S25 built comp B's palette that way while the held run read the real `dist`.
- `motion:check` with a 3 s hold takes about 20 s a row: 156 rows is nearly an hour. Each run launches its own Chrome with its own profile, so two runs on halves of the routes are safe and halve the wait.
- `eslint.config.js` refuses `font-bold` and `font-extrabold`, and the config-protection hook keeps sessions out of it. Check the lint's vocabulary before renaming a class across the site: a rename to `font-extrabold` failed lint 26 times.

### 2026-12-13: A focus ring in the accent vanishes on a band of the accent

Comp B draws focus as a coral ring and sets its contact block on a coral band; comp C draws a basalt ring and sets its roles on a basalt slab. Tabbing there showed nothing, 1:1, and 24 screenshots at four widths in two languages didn't show it either, because nothing had focus. The code review found both. Wherever a section changes the ground, check the focus ring against that ground, by tabbing to a link in it and reading the computed `outline-color`. The `accessibility` skill already asks for 3:1 against every background a ring lands on, or a ring in `currentColor`; the comps had a fixed colour.

### 2026-12-13: A picked palette has to go through the theme, not only the swatches

S24's swatches proved coral `#FF6A4D` carries the ground's colour at 6.55:1. `deriveThemeTokens` would have put white on it instead, 2.83:1, because it picks the label by the accent's luminance (0.321, under its 0.4 line), and it fixes dark-mode text at `#e0e0e0` whatever the pick says. Before a palette becomes tokens, run its three theme colours through the derivation and compare what comes out with the comp. S25's prompt carries this one.

### 2026-12-13: Tool notes from S24

- `Page.captureScreenshot` in WebP fails with "Unable to encode screenshot" above WebP's 16,383 px. A full-page phone shot at DPR 2 passes it: scale the clip to `16000 / (height × DPR)`.
- The Fact-Forcing Gate refuses `rm -rf` even inside the scratchpad. Write each run to a fresh folder instead.
- Branch previews on Vercel ask for a Vercel sign-in, so they can't show the owner anything. Screenshots committed to the branch, linked in the PR through `raw.githubusercontent.com`, work because the repository is public.

### 2026-12-13: A line laid over a blueprint paints under it unless it's positioned

The failed-demo message shares the stage's grid cell with the blueprint and comes after it in the DOM, yet it didn't show: the blueprint's cards are `relative` or `absolute`, and positioned boxes paint above every in-flow box, whatever the order. The test passed, since jsdom paints nothing, and only a screenshot of the built page with the widget's chunk renamed, so it 404s, showed it. `relative z-10` fixed it. Put an overlay in a stacking order of its own, and look at it in a browser with the failure forced.

### 2026-12-13: A held font shows the shift a plain run can't

`/writing` lost 0.13 of CLS on phones in production when Inter Tight arrived, and `motion:check` read nothing, because localhost serves the font before the first paint. Holding the face with `--hold inter-tight --hold-ms 3000` showed it: 0.1139 at 375 px on the build before the fix, 0.0006 after a local face sized to Inter Tight's metrics. The same hold showed what the fix doesn't cover: the hero still moves when Inter, the body face, swaps in. This is the CLAUDE.md rule on holding a file back, applied to fonts. The method is under "Families" in `docs/DESIGN_SYSTEM.md`.

### 2026-12-13: A background check can stall while the machine sleeps, and look as if it's running

The `--hold-ms 3000` run over 26 routes stopped at 113 of 208 lines when the Mac slept, and its process was still alive ten hours later, with no error. A running process isn't progress: read the log's modification time (`stat -f %Sm`) before waiting on a long check, and rerun only the routes it didn't reach. Separately, `motion-check.mjs` has no `--help`: an unknown flag runs the default check against port 4173, which may be another session's server.

### 2026-12-13: A new migration reaches every older test in `db/tests`

`db/tests` applies every migration before its first check. 0049 soft-deletes six block types, so it had already removed the `kit_cta_banner` and `kit_process` rows that 0023's and 0025's checks read, and their replays then put fresh rows beside the deleted ones. Two older checks failed, and the same test passed 290 of 290 without 0049, which named the cause. Scoping those two queries to live rows fixed it, and 0049's own check leaves the removed types out of "every other live block is untouched". This is the third time, after "A content migration has to leave an empty database alone" and "A replayed migration test has to recreate what the first pass removed", so it's now a rule in `CLAUDE.md`.

### 2026-12-12: Moving a picture into the first screen makes it the LCP

S22 put NexusRoute's map under the frame on a narrow screen, where the stats and stress test used to push it below Lighthouse's 412 × 823 first screen. The LCP went from the description at 3.65 s to the first map tile at 5.01 s, performance 90 to 82, while the same runs' unthrottled trace had the tiles arriving sooner than before (827 ms against 1066). Fetching the widget's code at hydration moved the simulated figure 0.12 s and a `preconnect` to the tile host 0.02 s: the simulation counts every request that starts before a picture's paint, and the chain to a map tile is all of the page's code. Compare the LCP element before and after, not only the number, and when a picture becomes the LCP, the way down is a picture that needs no code. Third lesson on the simulation; added to "Measuring LCP" in `docs/DESIGN_SYSTEM.md`.

### 2026-12-12: A blueprint on the widget's own classes still differed at one width, four times

Each demo's blueprint is drawn on the widget's class constants, and still came out taller than the widget at a single width each time, by 6 to 18 px. Four causes, each now a line in "Demos" in `docs/DESIGN_SYSTEM.md`:
- flex shrinks an item by its size inside the border;
- Chrome hyphenates one text node differently from three (the site sets `hyphens: auto`);
- a native slider's line is as tall as the browser draws it;
- a `pre` keeps its own `white-space` unless the class is on it.

Only measuring found them: hold the widget's chunk, read the blueprint's height, release it, read the live stage's, at 17 widths in both languages. Hold the chunk with CDP's `Fetch.enable` and a URL pattern, which pauses it. `Network.setBlockedURLs` fails it instead, and with no error boundary anywhere in the site, the failed lazy import took down the whole page. That is how `KeepBlueprint` came about.

### 2026-12-12: Tool notes from S22

- The Fact-Forcing Gate refuses a Bash command that contains `truncate`, the Tailwind class, as if it were destructive SQL. Put the script in a file in the scratchpad and run the file.
- A script on `launchChrome()` can hang at `close()` after its last line. Killing it leaves the headless Chrome under PID 1. Stop such a run once its lines are in, then kill the orphan by its `devtools-profile-*` folder.
- `site-built` died while the session waited out a usage limit, and the next script failed with "bp is not iterable" rather than a refused connection. Check `curl localhost:4173` first, as "Checking motion" says.
- A change that moves a page's LCP needs CI's own medians for its limit, and those exist only once the PR's job has run five times. Open the PR without `merge-when-green`, rerun the job, set the limit, then add the label.

### 2026-12-12: Compare two renderers' cards by each line's box, not by pixels

Satori's `og.png` and Chrome's differed in 24,002 of 756,000 pixels, 7,779 of them by more than 64 levels, which reads like a different card. A diff image showed every difference on a glyph's edge: anti-aliasing, not layout. The bounding box of the ink in each line (mark, name, headline, foot) matched within 1 px, and that is what "match in layout and type" means. Both PNGs decode in Node with `zlib` alone (IHDR, inflate the IDATs, undo the row filters), so no image package is needed. S21's done file has the steps.

### 2026-12-12: A picture the build draws reaches the page as a path with the content's hash

The cover generator is about 2 KB of code, and the entry had 917 bytes of gzip left. The build draws each cover into `dist` and the page carries only `/covers/writing/<slug>.<hash>.svg`, about 220 bytes in all. The hash is of the post's body, which the browser has: after the idle snapshot refresh, a post edited since the build asks for a file that isn't there and hides its picture, instead of showing the shape of the old text. A file the build writes and a page asks for gets a line in `prerender:check`, or a renderer that stops writing it goes unseen.

### 2026-12-11: `claude -p` doesn't load a plugin synced from claude.ai

The Vercel plugin comes from the owner's claude.ai account, not from any `settings.json`. The desktop app downloads it under `~/Library/Application Support/Claude/local-agent-mode-sessions/*/*/rpm/plugin_<id>/` and passes it to each session as a plugin folder. A plain headless run doesn't have it, so a measurement there reads 0 characters whatever the setting, and any cut looks like it worked. Pass `--plugin-dir <that folder>`, and run the same command without the change first to see the plugin's text arrive. Find a plugin's folder from its hook file: `find ~/Library/Application\ Support/Claude -name <hook>.mjs`.

### 2026-12-11: A settings change reaches the desktop app only through the main checkout

PR #185 denied 60 ECC agents and exempted routine commands from GateGuard, and was checked with `claude -p` in its worktree, which reads the worktree's own settings. The desktop app reads `.claude/settings.json` from the main checkout, which was four commits behind, so no session got the change: they still listed 68 agents, and GateGuard still stopped the first command. Pulling the main checkout dropped the 60 agents from a running session at once. Check a settings change in a desktop session after pulling the main checkout: `env | grep <variable>`, or the agent list in its transcript. This is the second time a stale main checkout cost a session, so pulling it is now a rule in `CLAUDE.md`. Also: `skillOverrides` and `Skill(...)` deny rules don't shorten a plugin's skill list.

### 2026-12-11: A hook that writes the address is tested on the hash and on the same address

Every unit test passed while choosing a tool on `/about` dropped the hash, and with it a preview token, and while a link to the page the reader was on stopped scrolling to its top. Two review agents found both. react-router's `setSearchParams` navigates to `?query` alone, so the hash goes. The scroll hook had learned to skip a change of the query by remembering the path, and that also skipped a second navigation to the same path. Now `choose` navigates with `{ search, hash }`, and the hook runs on `location.key` and skips only when the path is the same and the query differs. A hook that writes the address gets a test that starts with a hash, and one that navigates to where it already is.

### 2026-12-11: Tailwind 4's `scale-y` is the `scale` property, not `transform`

The first check of the proof line read `transform: none` at rest, mid-hover and fully hovered, which looked like a line that never drew. Tailwind 4 writes `scale-*` to the CSS `scale` property. `getComputedStyle(line).scale` read `1 0`, `1 0.91` at 120 ms and `1`. "Proof and time" in `docs/DESIGN_SYSTEM.md` says so.

### 2026-12-11: The schema tests have only the rows the migrations made

0047's dates checked out on fendr and proof-app and failed on the other five roles, because the test database never had them. Production's older roles came from the first seed, not a migration. A test block for a data migration plants the rows it expects and checks it planted them, as 0034's block does.

### 2026-12-11: Put `merge-when-green` on the PR when it's opened

S18 opened PR #181 bare, finished a check, then added the label. CI had already started on the open, and its merge job read no label, said "this PR waits" and exited green. A label runs no workflow: `ci.yml` listens to `pull_request` with its default types, and `labeled` isn't one. The PR sat green and open until `gh run rerun <run> --job <merge job>`, which reads the labels afresh. Pass `--label merge-when-green` to `gh pr create`. If a check still has to run first, leave the label off and re-run the merge job once it's added.

### 2026-12-11: A check that needs images or focus runs in its own Chrome, after a `curl`

Twice the work rows looked empty in the browser pane. A hidden pane never loads lazy images. And twice the `site-built` server on 4173 had died without a word: `curl` read `000`, and every check after that measured an error page. Then keyboard focus seemed not to play a clip, because headless Chrome has no window focus, so `element.focus()` fires no `focus` event. Start every browser check with `curl -s -o /dev/null -w '%{http_code}' localhost:4173`. Restart with `preview_start site-built` on `000`. Run checks that need lazy images or focus over CDP in a Chrome from `scripts/devtools.mjs`, with `Emulation.setFocusEmulationEnabled` on.

### 2026-12-11: Lighthouse on a phone caught a font shift `motion:check` reads as nothing

Lighthouse mobile read CLS 0.029 on `/ru/work/`, while `motion:check` at 375 px read 0.0001. The Russian H1 re-wraps when its Cyrillic face arrives, and localhost serves that face before the first paint. Throttled Lighthouse, and a 412 px emulation against production, both showed the list moving up 45 px at about 1.4 s, on `main` as on the branch. This is the rule under "Commands" in `CLAUDE.md`, hold the file back before calling a shift fixed, applied to fonts. The 2026-12-08 lesson, measure production with the same tool, settled whose shift it was. The fix is a debt line in `STATE.md`.

### 2026-12-09: Map a pointer through a rect read at the event

Every test passed while the Lab specimen's light landed in the wrong place after any scroll. `onPointer` used the box's rect from the last layout, and only a ResizeObserver ran layout, which a scroll never wakes. jsdom's rects never move, so no unit test could see it. Moving the mouse in Chrome after a scroll did, counted through `drawArrays`. Read `getBoundingClientRect()` in the handler, and keep from layout only what a scroll can't change: offsets inside the box and the scale.

### 2026-12-09: A canvas at opacity 0 costs the GPU nothing, so it measures nothing

To stop the specimen swapping for the contour field in view, which `review-animations` counts as a jarring change, it first measured its frames at opacity 0. The code reviewer doubted that, and a test settled it. A heavy shader in Chrome took 50 ms a frame at opacity 1, 16.7 ms at 0 and 50 ms at 0.01. At 0 the compositor skips the layer, and the GPU's work goes with it. So every device would have passed the frame rule. The piece now measures at 0.01. With a heavy shader loading the GPU from a visible canvas beside it, the piece fell back to the poster, as it should. Neither CPU throttling, which left the frames at 16.7 ms, nor a busy main thread tests a GPU: the busy thread tests only the fallback's code path. "WebGL" in `docs/DESIGN_SYSTEM.md` has the procedure.

### 2026-12-09: Don't build while a check reads `dist`

A `motion:check` run that overlapped a rebuild stopped at 14 of its 16 lines and stood there for 15 minutes without an error. Build, then check, and run again any check that overlapped a build. The 2026-11-05 tool notes said the same of edits during a browser check, so this is now a rule under "Commands" in `CLAUDE.md`. Separately, a new worktree has no `.claude/skills/`, because it's gitignored. A skill the plan names, such as `review-animations`, is read from the main checkout's copy.

### 2026-12-08: What sits beside a label is checked in the browser, at 320 px, in both languages

Every test passed while the refusal cross on Nova Prism's narrow drawing overlapped "70 operations" by 3 px and "70 операций" by 1 px. The layout tests estimate label widths from a per-character size, and `motion:check` fails a label wider than its box, but nothing set the cross against the label. Pressing the button in Chrome at an emulated 320 px showed it, and `getBBox` on the text and the cross measured it in the web font. The narrow drawing was already at its 272 px, so the fix was a rule rather than room: every cross now sits on the border where its packet is stopped, where no label is. Measure any mark, badge or icon that shares a box with text in the browser, at the narrowest width, in each language.

### 2026-12-08: `motion:check` against production says whether a shift is yours

The local check showed early shifts on `/work/nova-prism` of up to 0.0306 and on `/work/norav` of up to 0.0136, near the figures the change had added. The same command with `--base https://norav.dev` measured the same values, to the digit, on version 37, which had no new drawing there. One run settles it, read-only, before any time goes into a shift that isn't the change's.

### 2026-12-08: Read the published version from health, and narrow the page by emulating it

Right after version 37's release, `curl` on the manifest still read version 36. The CDN keeps the manifest for 60 seconds and may serve it stale once while it fetches again; `api/health` is `no-store` and read 37. Then `resize_page` to 375 px left the page at 500 without an error, and `innerWidth` was the only sign. The 2026-11-05 tool notes already record that floor twice, for a window and for headless Chrome. Both points are now in "Check the result" in `docs/plan/runbook-publish.md`.

### 2026-12-08: LHCI asserts on the median run, and a rerun drops the earlier attempts' reports

Recalibrating PR #171's LCP limits took five CI attempts of one run. Once the run was rerun, the API no longer listed attempt 1's `lighthouse-1` artifact, so the five became attempts 2 to 6, each downloaded with `gh run download` as soon as it finished. `aggregationMethod: "median-run"` asserts on the run whose FCP and TTI sit closest to their medians, not on the median LCP; a passing run records no value in `assertion-results.json`. Both readings gave the same limits this time, but the table in STATE gives the median runs, since those are what CI compares.

- Download each attempt's report when it finishes, before starting the next.
- Compute the median run as Lighthouse does when the limit is close.

### 2026-12-08: A local LCP gain shrank on production

Inlining the stylesheet took `/` from 0.90 to 0.78 s locally and from about 907 to 755–830 ms on CI's median runs, but production moved about 0.05 s: 1.01 and 0.97 s after the merge, against 1.06 and 1.03 before. The live median still sits on the 1.0 s line. A local or CI gain is a direction, and only `measure:live` after the deploy says where production landed.

### 2026-12-08: A pushed branch that was rebased goes up under a new name

S15's branch had the audit's two commits on origin. After the rebase onto #171, the force-push with lease was refused by the permission check, so the same history went up as `claude/s15-diagram-kit`, and the old name's remote kept only those two commits. Plan for it: once a branch is pushed, rebase it only if a new name is acceptable, or merge `main` into it instead.

### 2026-12-08: A runbook step runs as its own short command

The rehearsal's restore, sent as one chain that first cleared the data folder recursively, was refused. Split into the runbook's own steps, into a folder that didn't exist yet, each step ran and reported its exit code, which also shows which step failed.

### 2026-12-08: A simulated LCP moves with what finishes beside the paint, and with the document's size

`/` read 1.03–1.06 s on production. The cause wasn't the bytes on the first page. On `/` the LCP is text, and Lighthouse's estimate counts the document, the linked stylesheet, and the first parse, layout and paint. The task that handled the stylesheet's arrival also handled the entry script's or the snapshot's whenever one landed in the same moment, so the estimate waited for that download too: 991–1031 ms against 915–920. With the stylesheet in the head, the paint depends on the document alone: `/` 903 → 781 ms on the same Mac.
- The opposite holds where the LCP is a picture. The simulation starts every request after the document has finished. 15 KB of stylesheet took `/about` past the first round trip's 14.6 KB, and the photo read 150 ms later. So text pages carry the stylesheet, and picture pages link it (`scripts/inline-stylesheet.mjs`).
- To find the cause, read the trace: which requests finished before the observed paint, and which task handled them. Blocking a request (`lhci collect --settings.blockedUrlPatterns=…`) tests a guess in five runs.

This is the second lesson on how the simulation builds LCP, after 2026-12-05's "counts every request that starts before the paint". It's now "Measuring LCP" in `docs/DESIGN_SYSTEM.md`.

### 2026-12-08: Compare two builds interleaved, on one server

`/about`'s file was byte-identical to `main`'s, and it read 2853 ms on one `vite preview` and 3004 on another, five runs each. The first comparison had served each build from its own server, and blamed the change for the difference. Swapping the file on one server, four rounds of three runs each, read linked 2853 and inline 3005 in 9 of 12 runs each. Lighthouse's estimate takes discrete steps of one round trip, so noise doesn't average out across a few runs. Interleave, on one server, before calling a difference.

### 2026-12-08: Vite's preload helper fetches an entry stylesheet the page doesn't link

A lazy chunk that imports the entry lists the entry's stylesheet among its dependencies. Vite's helper looks for `link[href="…"][rel="stylesheet"]` and adds one when there is none. Deleting the file after inlining it would fail those imports with "Unable to preload CSS". `build.modulePreload.resolveDependencies` can't drop it, because Vite appends the CSS after that hook has run. A `disabled` link satisfies the helper, and Chrome neither fetches nor applies it: check that on a test page before relying on a browser's handling of an attribute.
### 2026-12-07: The main checkout doesn't follow merges, and a stopped session's work can sit in its worktree

The owner looked for S13 and S14 in the main checkout and found nothing. Its `main` was 35 commits behind `origin/main`, because sessions merge through PRs from their worktrees and nothing pulls the main checkout. Nine finished worktrees were still there, and one of them held S15's kit, uncommitted, on no branch.
- At the start, `git fetch --prune` and `git rev-list --count main..origin/main`. After a merge, `git -C <main checkout> merge --ff-only origin/main`.
- Before removing a worktree, read its `git status`. `git worktree remove` without `--force` refuses a dirty one, which is the guard: never add `--force` to get past it.
- Commit at each green step, so a session that stops at its limit leaves its work on a branch.

### 2026-12-07: Vitest runs what `tsc` refuses

S15's `.at()` calls passed their tests and failed `tsc`, because `tsconfig.json` has `lib: ES2020` and Vitest doesn't type-check. Run `npx tsc --noEmit` with the tests during TDD, not only before the PR.

### 2026-12-06: CI's gzip reads more than a Mac's

PR #170 failed `size:check`. The entry read 104,544 bytes of gzip on a Mac, 56 under the limit, and over 104,600 on CI. It was the same file, with the same hash, measured the same way: `gzipSync(bytes, { level: 9 })` on Node 26. CI runs Linux on x64, and its zlib finds other matches. The script said "between Node versions", and it differs between machines too.
- Keep a margin of a few hundred bytes by a Mac's figure, or read CI's. `size:check` now prints the bytes left on every line, so CI's log shows the real margin.
- The fix freed room instead of raising the limit. The drawing's code didn't need to be in the entry. `HeroSection` loads `SystemsStack`, with `Enhance` and its schedule, through `lazy()` inside `Suspense`. The prerendered markup stays until the chunk comes, and the fallback holds the drawing's box for a visit from another page. The entry went to 103.3 KB gzip, 1,326 bytes under the limit on a Mac.
- Hold the new chunk back to check it: `motion:check -- --hold /assets/SystemsStack- --hold-ms 3000` read no shift. `hydration.test.tsx` now hydrates `/` and waits for the drawing to hydrate in place.

This is the second time, after "When a budget trips, read the source map before raising the limit", that a budget trip had a better answer than a higher limit. It's now a bullet in "Budgets" in `docs/DESIGN_SYSTEM.md`.

### 2026-12-05: The entry has 56 bytes of gzip left

S13 left 1.5 KB gzip of room for S14. The hero drawing, `Enhance` and its schedule took nearly all of it: the entry went from 103.0 to 104.5 KB gzip, 104,544 of 104,600 bytes.
- `size:check` prints tenths of a KB, which hides a margin this small. Measure as it does, `gzipSync(bytes, { level: 9 })` on the entry file, and compare bytes.
- Two changes bought back about 30 bytes: a grid of 4 cells, whose coordinates come out exact so the path needs no rounding code, and `vector-effect` as one CSS rule instead of an attribute on every path.

Anything new on the first page needs room made for it first. Everything else goes in a lazy chunk.

**Correction, 2026-12-06:** CI read this entry past the limit. See "CI's gzip reads more than a Mac's" above.

### 2026-12-05: The repo has no formatter config

`npx prettier --write` gave `SystemsStack.tsx` Prettier's defaults: double quotes, semicolons, 80 columns. 6a5b9f3 shipped it that way, and 668ab22 put it back. ESLint doesn't check formatting, so nothing failed.

Write in the style of the files around it: single quotes, no semicolons, long lines. Never run a formatter the repo doesn't configure.

### 2026-12-05: A wrapper moves the font-swap shift even where it draws nothing

The hero drawing sits in a grid beside everything under the H1. Wrapping the subtitle, buttons and availability line in two new divs took `/`'s font-swap shift at 375 px from 0.0179 to 0.0185, although the drawing is hidden at that width. Below 1024 px both wrappers are now `display: contents`, and the shift is `main`'s to the digit at 375 and 320 px, on `/` and `/ru/`.

Compare a first-screen change with `main`'s build under the same command, at every width, not only where the change shows.

### 2026-12-05: Checking motion on localhost

- `cms.norav.dev` answers only `norav.dev`'s origin. A page served from localhost logs a CORS error for its idle checksum fetch, so an empty-console check fails on that alone. `motion:check` fetches those requests from Node and answers them with the page's origin. Lighthouse blocks them instead, as `lighthouserc.json` does.
- A finished animation without `fill` drops out of `document.getAnimations()`. After the request has played, `0 running` is the expected end. Catch a frame from the middle while the animation runs.
- Testing Library's automatic `cleanup` runs after a test file's own `afterEach`. A test that removes a `requestIdleCallback` stub in `afterEach` unmounts into a browser without it, and the effect's cleanup throws. Call `cleanup()` first in that `afterEach`.

### 2026-12-05: What the session's hooks refuse

- GateGuard asks for facts before the first edit of each file. On docs it kept refusing a large first edit with the facts given. A one-line first edit went through, and the large edit after it.
- The worktree isolation hook refuses writes to the main checkout's `.claude/skills/`. Write a new skill in the worktree's own gitignored copy, and leave a note in the shared notes folder for the main checkout to copy it.
- `rm -rf` is refused. Swap folders with `mv`, for example to serve `main`'s `dist` from `site-built` and put the branch's back.

### 2026-12-05: CI budgeted a build that never ships

`vite.config.ts` reads `VITE_CMS_URL`. Vercel sets it, and so did the main checkout's `.env`, but CI didn't.
- With the address, the entry keeps `ContentProvider`'s idle check for a newer publish. Without it, the minifier drops that code as dead, about 2.1 KB raw.
- CI passed a 322.3 KB entry while production served 324.4, already past the 323 KB limit. The plan's "2 KB difference between Node versions" was this, not Node: Node 20 and 26 build the same file byte for byte.
- Since S13, CI builds with the address, and `size:check` refuses a build without it.

Before setting a budget, build exactly as the deploy does, and compare the file with the live one byte for byte.

### 2026-12-05: i18next shows keys, not a wait, when a namespace is missing

With `resources` set and no backend, react-i18next's `hasLoadedNamespace` says yes to any namespace. A section that reads unloaded strings renders their keys, and never suspends.
- So a lazy namespace has to resolve in the same promise as the section module: `named` and `animated` in `blocks.tsx`, and `TerminalSlot`.
- The server can't rely on the section's own loader. `lazy()` resolves once per process, so a second locale would find the module cached and skip its strings, and `renderRoute` loads every lazy namespace for its locale itself.

A test that builds its expected text with `i18n.t` passes on keys too. Assert at least one string in plain words.

### 2026-12-05: The server and the browser renderer don't share a process cleanly

`hydration.test.tsx` prerenders a page and hydrates it in the same jsdom realm. That surfaced three problems:
- **Context values.** Fizz leaves each context's value set after a render, so the client read the prerender's router as an outer one: "You cannot render a `<Router>` inside another `<Router>`". An empty `prerenderToNodeStream(<></>)` through the same module puts them back. React still logs "Detected multiple renderers concurrently rendering the same context provider", which a reader's browser never sees, so that one message is filtered by name.
- **Module state.** `vi.resetModules()` doesn't reset externalised dependencies. The i18next singleton survives, so `index.ts`'s second `init()` is what rebuilds the store, and a test that wants a fresh page imports `../index` again after the reset.
- **Leaking roots.** A failed test's root kept hydrating into the next test's DOM. Keep every root `hydrateRoot` makes and unmount it in `afterEach`.

### 2026-12-05: Lighthouse's simulated LCP counts every request that starts before the paint

`/about`'s photo paints 50–60 ms after the request on `site-built`, but Lighthouse reads 2.9–3.6 s. Its slow-4G simulation counts every request that started before that paint, the fonts and lazy section chunks included. That holds performance at 95–96, against the 0.95 CI asks of every route. A text LCP that paints before the fonts are requested (`/`, `/ru/`, `/work/norav`) reads 0.90 s on the same build. Before cutting bytes for a score, read `lcp-breakdown-insight` and the requests that start before the observed LCP.

### 2026-12-04: An agent's report isn't a source either

Planning Milestone 3, the compacted summary and the planner's notes both started the experience axis at 2020, from the TIRSoft lead role. `facts.md` and the published timeline start at Aug 2018. The planner also named a `useHoverClip` "from the Lab cards" that exists in neither repo. Reading `facts.md` and searching both repos before writing the prompts caught both. This is the second time, after "A summary isn't a source", so it's now part of the facts rule in `CLAUDE.md`.

### 2026-12-04: Only production proves a link that leaves the app

S7, S9 and the Tech debt entry all said a plain `<a href="/lab/">` was enough. It wasn't: `useRouterLinks` sent every same-origin click to the router, so "Open the Lab", the footer's CV and «Русский» drew this site's NotFound or kept the English copy on norav.dev, while `vite preview` showed nothing wrong, since it has no rewrite or redirect to lose. `curl` passed too, because it never runs the click handler. This is the second time, after "A rewrite pattern can match every page but its index", so it's now a rule in `CLAUDE.md`: click such a link on norav.dev after the merge.

### 2026-12-04: Localhost hides what happens while a file loads

Every still on `/work/norav` was already loaded when the browser pane first read the page, so the frame it holds before the file arrives couldn't be measured that way. A copy of the figure pointed at a local port that accepts and never answers held its pre-load box: 801 px on this branch, 721 px with `main`'s classes, so the old shift was 80 px. This is the third time local files arrived too fast to show a fault, after the stills in "Check media loading in a real Chrome" and the held lazy chunks for hydration races. It's now a rule in `CLAUDE.md`. The method is in the Tool notes.

### 2026-12-04: A brief's route can miss what's published

The brief said to have publish carry the library item's width and height. Version 35's case-study figures are all site paths in `public/assets/case-studies/`, so that alone would have changed nothing on the live pages. Reading the baked snapshot first showed it, and the site now measures its own files as well. The rule is "Start here" in `CLAUDE.md`: check a claim against the code and production, a brief's claims included.

### 2026-12-04: A field publish adds must be in the schema

`withFigureSizes` writes `width` and `height` after validation. A restore runs each block through the schema again and keeps what it parsed (`publish-restore.ts`), and a Zod object drops keys it doesn't know. A field that publish adds but the schema lacks would therefore vanish on the first restore. It has to be in the schema, `.optional()` with no default, so nothing else changes.

### 2026-12-04: A summary isn't a source

After the context was compacted, the first draft of this session's done file described two review findings that neither reviewer had made. The summary only said "two LOW notes", and the rest was filled in from memory. The transcript had the real findings. After a compaction, take findings and numbers from the transcript or run the check again.

### 2026-12-03: A script nothing checks drifts from the registry

`npm --prefix cms run import` threw on `tech_marquee` once #128 removed it with `bento_grid` and `projects_intro`, and `db:reset` left a fresh database with the seed and four blocks. Nothing could have caught it: `cms/scripts/*.mts` is outside `tsc`'s `**/*.ts` and vitest's `src/**/*.test.ts`. This is the second time, after "The CMS is linted only by its build", so it's now a rule in `CLAUDE.md`. The import's build and checks are in `cms/src/lib/import-content.ts`, where a test fails if the registry loses a type the import places.

### 2026-12-03: The CMS is linted only by its build

`npm --prefix cms run typecheck` and `test` passed. Then `next build` failed on `no-control-regex` in a new `src/lib` file. The root `npm run lint` covers `src`, `packages`, `server` and `api`, not `cms/`, so Next's build is the only lint the CMS gets. `cms/tsconfig.json` includes `**/*.ts`, which doesn't match `.mts`, so nothing type-checks `cms/scripts/`. vitest only runs `src/**/*.test.ts`. Run the CMS build before calling a CMS change green, and put a script's logic in `cms/src/lib`, where it is checked and tested.

### 2026-12-03: A RED that can't compile proves little

The first RED for `user:add` was a missing module, which says nothing about whether the test sees the bug. Against a stand-in that behaved like the old prompt, 9 of 15 failed, and the fake screen read the password. Before writing the fix, run the test once against the old behaviour.

### 2026-12-03: npm prints a script's arguments back

npm 11 echoes `> tsx … --password …` before it runs a script. A secret passed as a flag therefore shows in the terminal and its scrollback, as well as in shell history and `ps`. `user:add:production` now refuses `--password`. Take secrets from a hidden prompt or a pipe.

### 2026-12-03: Removing the label doesn't stop a merge already pinned

#160's `Merge when green` job had already pinned the first commit when its label came off for a follow-up. It merged that commit two minutes later, and the follow-up pushed after it went to a branch whose PR had already merged. To add to an open PR, check `gh pr view <n> --json state` after pushing. If it says MERGED, open a new PR from the same branch.

### 2026-12-03: A memory outlives the fix it warns about

The auto-memory said that Publish in the local CMS always rebuilds production through the deploy hook. `dev:local`, the `cms` launch entry, has blanked `SITE_DEPLOY_HOOK_URL` since `c92e725` on 2026-11-22, and the hook's code had moved from the publish route to `cms/src/lib/publish-run.ts`. Two other notes repeated what `facts.md` and the plan now hold. No check reads the memory, so it drifts without anyone noticing. Check each entry against the code at every milestone, and correct it with a date instead of quietly rewriting it.

### 2026-12-03: Review the tag you install, not `main`

ECC's `main` was 62 hook files and about 7,000 lines ahead of v2.2.3, the tag the plugin is pinned to. The first hook review was of `main`, and it had to be done again on the installed copy in `~/.claude/plugins/cache/ecc/ecc/2.2.3`. The CLI also skipped ECC's npm packages, because its `package.json` sets overrides. Walking every `require` reachable from `hooks/hooks.json` showed that no hook needs them. When a plugin runs code, read what is installed, and follow the imports of what it runs.

### 2026-11-28: `overflow-hidden` turns a spill into a clip

S12 recorded MerchForge's total as a pixel from the card's edge at 375 px and 23 px over at 320. Measured against the left column's content box, the total's row was 87 px over at 320 and the size row 48 px. The card's `overflow-hidden` cut both: the total read "$2" and XXL was missing, and nothing scrolled sideways, so a `scrollWidth` check passed. Measure each row's right edge against its own column's content box, and look at the screenshot.

### 2026-11-28: A line inside published chrome plays the chrome's part

"Shell: zsh 5.9" in `neofetch` looked like a false claim, since no zsh runs here. But the terminal's title bar and status line, both CMS copy the owner reviewed, call it zsh. Rewriting the one line would have made the terminal contradict itself. Read the copy around a string before deciding it's a claim.

### 2026-11-28: fontsource's per-subset files declare no unicode-range

Adding `@fontsource/inter/cyrillic-400.css` beside `latin-400.css` looked like adding Russian glyphs. Neither file has a `unicode-range`, so two faces of one family and weight both matched every character. Every page fetched both, the Cyrillic file first, and Lighthouse CI read LCP 2.16 s on `/` against 0.92. Local Lighthouse read 0.90 s for the broken build and the fixed one alike, so only CI showed it. The network list in a local report showed the cause: five Cyrillic fonts on an English page. The per-weight files (`400.css`) have the ranges but bring Greek and Vietnamese, whose small files Vite inlines into the stylesheet: 15 KB gzip became 37. Declaring the faces with their range was the fix. Read a font import's `@font-face` before trusting it, and read the fonts a page fetches.

### 2026-11-28: A translation can't reach a field the English row doesn't hold

The experience period was entry data. Publish lays a translation over the English row with `mergeLocale`, which keeps the English shape, so a Russian period was dropped without a word: the dry run validated, and `/ru/about` showed "Sep 2026 — Present". Only reading the Russian page found it. Anything a translation should reach has to be in the translatable row: moving it there is a migration, and the published shape doesn't change.

### 2026-11-28: A release that needs new code goes out behind a gate

Russian needed the CMS's new schema at release time, so the code had to merge first. But merged code that serves `/ru` would have shown English in Russian pages until the release. One list, `published-locales.json`, drives the prerender, the switch, hreflang and the sitemap, and a test ties `vercel.json`'s redirects to it. The code merged with `["en"]`, the migration and release followed within minutes, and a small PR flipped the list with version 34 baked. Split a change so that whatever merges renders correctly with what's published at that moment.

### 2026-11-28: Translated words are longer, so check the narrow widths again

The English layout held at 375 px. In Russian, «Масштабные» at the display size was 360 px wide in a 327 px column, «Обо мне» wrapped in the menu, and the language switch no longer fit beside three Russian items. Hiding elements and comparing `scrollWidth` with `clientWidth` on every text element found each one in one pass. Measure the translated pages at 320 and 375 px before the review, not the source.

### 2026-11-28: A first publish of a kit section can paint unstyled

`/writing` was the first page to open with a kit section. Its stylesheet comes with a lazy chunk, so the prerendered page painted unstyled and shifted: Lighthouse 77, CLS 0.41. A page that renders a kit section now links that stylesheet in its head, and `prerender:check` fails without it. A worst-case pass also found one unbroken word widening every card, because a `1fr` track grows to its content's minimum, as in S10's History table.

### 2026-11-28: In zsh, `path` is PATH

A loop variable named `path` replaced PATH, and every command after it in that shell was "not found". Name it `route`.

### 2026-11-28: An optional asset shouldn't put the owner on the critical path

S11's plan waited for the owner to generate one image, and the owner asked what the session was waiting for and told it to finish alone. Everything else had been built so the plate was optional: two empty CMS fields, a component that shows nothing without a caption, a script to process the image later. That's why the session could ship the same day. When a step needs the owner's hands and isn't essential, build it so the session can finish without it, and say up front that it will.

### 2026-11-28: A Neon dump doesn't restore into plain Postgres as it is

Its schema sets `pg_attver` on a column of `publications`, which only Neon knows, so `pg_restore` skipped the whole table and then every row of it. Write the pre-data section to a file, drop that line, and run it with `psql` before the data. And a private Postgres in the scratchpad can't open its Unix socket, because the path passes 103 bytes: listen on TCP only. The runbook's rehearsal section now has the commands.

### 2026-11-28: satori lays out content boxes, and keeps one font per name

The first cards ran off the bottom and the right edge: a padded root sized 1200×630 grew to 1360×774, and text with no width never wrapped. `boxSizing: 'border-box'` and a fixed text width fixed both. A Cyrillic title drew as boxes until each subset had its own font name, listed in `fontFamily`; two files under one name and weight, and satori keeps the first. Its debug mode, which draws every box, found each of these in one run.

### 2026-11-28: A hidden browser pane runs no animation frames

Checking the scroll bar in the pane, the bar stayed at zero: `requestAnimationFrame` never fired and `scrollY` stayed 0, because the pane was hidden. Headless Chrome through `puppeteer-core` ran the same page correctly. Check motion there, not in the pane, as with media loading.

### 2026-11-28: Two sessions were started for one plan step

S10's session started an S11 session, and so did the session that closed S10. One did the work; the other never ran. Before starting the next step, check `list_sessions` with `linked` for one that already has it.

### 2026-11-22: A prompt's "where we are" can be behind the code

S10's prompt said page metadata wasn't editable per page. The settings dialog already edited a search title and description per language, and the prerender already wrote them. The real gap was the share image, which the API accepted and no field set. Read the code a prompt points at before building what it describes.

### 2026-11-22: A restore that leaves the drafts alone has to guard every Publish button

Putting the drafts back from a publication would have meant reviving S2's 330-line restorer, lossy on library ids and hidden sections. Leaving them alone made the next publish quietly undo the restore. Five editors had their own copy of the publish call, so the guard went into the server, as a 409 until the caller says it asked, and the five copies became one helper. Without the server refusing, a copy that forgot to ask would have published straight over a restore.

### 2026-11-22: A hidden header can widen a page from inside a scroll box

The History table scrolled inside `.table-scroll`, and the page was still 499 px wide at 375. The visually hidden "Actions" header is `position: absolute`, and an absolute element escapes a scroll box that isn't positioned. Hiding elements one at a time and reading `scrollWidth` found it in one pass, as it did for the Lab in S7. The grid's `1fr` track had widened the page too, because `1fr` grows to fit its content's minimum; `minmax(0, 1fr)` doesn't. The collections table had both faults already.

### 2026-11-22: Stopping a preview server is a hard kill for PGlite

After `preview_stop`, the next local publication was version 35, not 4. Postgres logs sequence values 32 ahead, and an unclean stop skips them. The rows were intact. Expect gaps in version numbers after a stopped dev server, and don't read one as lost data.

### 2026-11-22: Ask the compiler which classes are dead, not the list

The tech-debt entry named four dead colour classes. Scanning `src/` with Tailwind's own scanner and compiling every candidate found twelve: OmniGrid's status tones were dead too, and the shipment modal had four names a September rebase (645f99f) put back from before the colour migration. A list is what someone noticed. The compiler's answer is the full set, and `colour-classes.test.ts` now asks it on every run. A committed snapshot can lag the CMS too: build with `CMS_URL` set before measuring a palette in the browser.

### 2026-11-22: A class the stylesheet doesn't know is silent, and the lint only reads `className`

The widgets' chosen state named `cyan-*` and `white` from a constant, so it compiled to nothing, the lint never saw it, and the live site shipped it. Check a new colour class in the built CSS, or compile it in a test as `selection.test.ts` does. Fixing it can also lower contrast: the dead `text-white/40` had been rendering at full body colour, and at its intended alpha it misses 4.5:1. Lighthouse didn't flag any of it, because axe can't read contrast over a gradient card.

### 2026-11-22: A release publishes every saved draft, not just the migration's rows

The dry run for 0036 and 0037 showed 118 changes where I expected 58. The other 60 were a theme saved in the CMS two minutes after the last publish, never published, with a secondary at 1.37:1 on its background. A release would have shipped it with the Lab. Count the dry run's lines by area and account for every one, and take the backup the rehearsal uses on the day of the release, since a draft can appear between two backups.

### 2026-11-22: Measure an owner's palette before asking about it

"Do you want this theme?" had no good answer until the draft was built and measured: Lighthouse 96, both hero buttons at 4.01:1. With screenshots side by side and a variant one lightness step away that scored 100, the owner chose in one word. Build both on the release's own content, run Lighthouse on each, and offer the nearest palette that passes.

### 2026-11-22: A replayed migration test has to recreate what the first pass removed

0037's test replays it after 0035's replay. 0035 put "594" back, but nothing re-adds Vue.js to the profile, so the test failed on a value already gone. Seed what the migration removes before replaying it, and check that the "before" state really holds it.

### 2026-11-22: A backup named by UTC date can overwrite today's

The runbook names the dump by `toISOString()` date. After local midnight in Yerevan it is still yesterday in UTC, so the new backup replaced the one taken earlier that day. Harmless here, since both were S9's own and the newer one is the rollback point, but check `ls` before trusting which file is which.

### 2026-11-21: Tailwind utilities can't be split across stylesheets

Giving each Lab exhibit its own utilities sheet looked fine on the exhibit and broke the shell: a later sheet's duplicate `.flex` beat the earlier `md:hidden`, and a hamburger appeared in a top bar. The comparison only looked at the exhibit's subtree, so it missed it. Keep utilities in one sorted sheet and split only scoped CSS, and compare whole pages (`document.body`), not the part you changed.

### 2026-11-21: Turbo's cache replay writes over `dist` without cleaning it

After a plain `pnpm build`, a cached `build:lab` replayed its outputs on top of the full build's `dist/lab`, so the "public" build still held hidden exhibits. Pass `--force` when the previous build in that folder was a different one.

### 2026-11-21: A repo going public publishes every pull request's head too

GitHub keeps `refs/pull/<n>/head` for every PR, closed ones included, and they become readable with the repo. The local clone had 439 commits; a `git clone --mirror` had 444, five of them reachable only from those refs. Scan a mirror clone before a visibility change, not the working clone. Commit author lines go public with it: here, one third person's e-mail.

### 2026-11-21: The reason a proxied call fails is in the platform log, for free

`/api/chat` answered a flat 502 "upstream" to four questions. `vercel logs --environment production --query upstream --expand`, from the main checkout (it's linked), showed Anthropic's own message: the credit balance was too low. Read the log before guessing at keys or model ids, and before spending more calls on it.

### 2026-11-21: A scanner's hit is a lead, and so is a checker's

gitleaks' four "generic-api-key" hits were the words "API layer" in an i18n file, and my keyboard check flagged seven cards with no focus style that draw their ring on a sibling through `group-has-[:focus-visible]`. Both looked like findings until the matched line and the component were read. Read the source of each hit before it goes in a report.

### 2026-11-16: Dropping a catalog entry doesn't drop what its package imports

S7's public build held only ten exhibits in the list and still shipped all 14 `.glb` scans. Rollup loads every module that code imports, dead branch or not, and Vite emits a module's asset files when it loads it, so tree-shaking the entry came too late. A Vite `resolveId` hook that gives the hidden packages an empty module fixed it, and `check:lab` now reads the finished build for `.glb` files and for the hidden exhibits' titles, in CI. Check an allow-list on the output, not on the list.

### 2026-11-16: A rewrite pattern can match every page but its index

`/lab/:path*` forwarded `/lab/favicon.svg` and `/lab` and sent `/lab/` itself to the site's 404, which is the address the Lab names as canonical. Local tests read `vercel.json` and passed. The preview sits behind Vercel sign-in, so the first real check was on production. Use `/lab/(.*)`, and curl the index address with a trailing slash as well as the files, right after a rewrite merges.

### 2026-11-16: A harness that shares one Chrome loses every run after its first crash

The first audit of 30 exhibits died on `camera` ("detached Frame") and failed all 50 runs after it with "Connection closed". It now launches a fresh Chrome per run and skips results it already has, so a re-run resumes. Also: a fast machine can't certify a phone. The numbers are an Apple M5 with the CPU throttled 6x and the GPU not throttled, so 60 fps there is a floor, and web3's 47 fps at 375 px is the thing to look at on a real device.

### 2026-11-16: Find what widens a page by hiding elements until scrollWidth drops

Camera was 424 px wide at 375 px. Listing elements whose right edge passed 375 found rows that were already clipped by an `overflow` ancestor and missed the real ones; hiding each element in turn and reading `documentElement.scrollWidth` named the three rows in a minute.

### 2026-11-16: Image metadata answers the licence question faster than the commit log

Four of the accordion's five pictures carry Google C2PA content credentials, which means generated, and the commit history said nothing. `strings` on every raster file and a read of each GLB's JSON header took a minute. Read both before asking the owner where assets came from.

### 2026-11-16: `vercel deploy` from a worktree can fail to upload

The CLI parsed `pnpm-lock.yaml` with a warning, then aborted the upload of 178 MB with `EPIPE`. The Git integration (`vercel git connect`) built the same commit in 31 seconds. Unique deployment URLs sit behind Vercel Authentication; a project's own production domain doesn't, and that's the one a rewrite has to point at.

### 2026-11-12: Don't publish a number that the content itself changes

The norav.dev study says "594 automated tests". The count was right on the code that merged, and two higher the moment version 29 was baked in, because some tests run once per published page. A count that a publish can move is out of date as soon as it publishes. Prefer a floor ("590+") or a number nothing on the site feeds.

### 2026-11-12: A block that has never been published hasn't been tested

`case_study` passed its unit tests in S3 and had never met real copy. `break-ui` with worst-case data in a scratch snapshot found nine problems in an hour: a clipped H1 at 320px, colliding keys, the eyebrow under the fixed menu, a 280px gap under the widget, portrait clips one per row, 150-character lines, `dd` before `dt`, and focus lost when a play button is replaced. Run it before the first publish of any block.

### 2026-11-12: The scratchpad doesn't survive a two-day review

The private Postgres for the rehearsal lived in the session's scratchpad, and it was gone when the owner answered. Recreating it took one command, because the backup was on the Desktop and the steps were in the runbook. Keep anything the release needs outside the scratchpad, and expect to rehearse again on a fresh backup after a pause anyway.

### 2026-11-12: Check media loading in a real Chrome, not the browser pane

The pane reported a `<video>` and an mp4 request on a fresh load, before any scroll. Headless Chrome on localhost showed neither, and I put it down to the pane. Production showed it again: there the stills above the clip arrive late, sit at zero height while they load, and pull the autoplay clip within its 200px margin. Localhost serves images too fast to show it. Delay the images with `page.route` when you check loading order, and believe a symptom that two environments agree on. The pane's viewport and visibility aren't a normal tab's. Playwright from Nova's `node_modules`, with the system Chrome, gives full-resolution captures, a true 375px viewport, reduced motion and request logs.

### 2026-11-12: Full-page screenshots draw the fixed header and the skip link mid-page

Playwright stitches a full-page capture at the scroll position, so the fixed menu and the off-screen skip link can appear halfway down. Check `document.activeElement` and the link's position before calling it a bug. Also, `vite preview` dies when `dist` is rebuilt under it: restart it before the next measurement.

### 2026-11-10: A migration that inserts rows can't repeat its rehearsal's checksum

The runbook said the production dry run must show the rehearsal's checksum. For 0034 it didn't, because the seven blocks it inserts get their ids from `gen_random_uuid()` in each database, and ids are in the publication. Masking UUIDs in both dry runs showed them identical line for line, and that's the check to make: a content difference would show through the mask, an id never does. S4's migration only deleted, which is why the rule held until now.

### 2026-11-10: A worktree with no node_modules runs the main checkout's

The worktree's `node_modules` was empty, so Node resolved packages from the main checkout, which was installed months ago and lacked `@fontsource/inter`. `tsc` and the tests passed against those old copies for an hour before a missing font file showed it. Run `npm ci` in a new worktree before trusting a check.

### 2026-11-10: A palette is also a contrast change

The D5 crimson reads 2.9:1 as text on the D5 background, and the derived 400 step 4.1:1, so every eyebrow and link painted in the accent would have failed contrast the moment the palette published, on a site sitting at exactly 95. The old lime passed only because it's bright. Accent text now uses a 400 step that clears 5:1, eyebrows are ink, and filled buttons take `primary-fg`, which the theme derives for whatever accent is published. Measure both palettes when a change ships before the publish that switches them.

### 2026-11-10: A content migration has to leave an empty database alone

`db/tests` applies every migration to an empty database and creates its fixtures afterwards. 0034 wrote blocks onto pages the early migrations had left, the fixtures then collided with them, and a dozen older checks broke. Guarding the whole body on "this database has a site" (a live hero) fixed it, and the test replays 0034 on the fixtures instead, twice.

### 2026-11-10: One grilling round closed the review

The owner asked to go through the open questions as a grilling: every question numbered with a recommendation, all independent ones in one round, the ones that depended on an answer in the next. Fifteen decisions took two rounds and two replies. Asking for a "yes" to each recommendation kept the replies short.

### 2026-11-07: Prerendered isn't the same as in the first paint

React 19.2 writes a Suspense boundary over about 12.8 KB as its fallback, with the content after it and an inline script that swaps them. So `/about`, `/work` and three other routes had all their text in the file and still painted a spinner, and `/work` read CLS 0.54. Every local check passed, because each one read the page after hydration, and `prerender:check` only looked for `<main`. Measuring the live site found it. Read the raw HTML: `<!--$?-->` means a section arrives by script. `progressiveChunkSize` turns this off, and `prerender:check` now fails on it.

### 2026-11-07: Check that the re-measure measured the new code

The first theory for that shift was a re-render after hydration. I removed it, re-measured, saw the same 0.54, and nearly read it as a second cause: `npm run build` starts with `tsc &&`, a test had failed to compile, and `dist` was still the old build, twice. Compare the entry file's hash before and after. Once a real build still read 0.54, the theory was plainly wrong, and looking at the shift's rectangles showed the real cause in minutes. Look at the evidence before fixing, and say which change did what: the PR records that the first two didn't move the number.

### 2026-11-07: A manual chunk swallows what it depends on

With no static import of framer-motion left in the entry, `manualChunks: { motion: ['framer-motion'] }` still got `motion` preloaded on every page. The chunk had grown from 153.5 KB to 189.2 KB, most likely by absorbing React, so the entry had to import it. I didn't confirm what it absorbed. Deleting the manual chunks fixed it. `entry-imports.test.ts` guards the source, and `size:check` guards the result.

### 2026-11-07: A wake can miss a merge

`Merge when green` commented and merged #124, and no event reached the session, which sat idle for 40 minutes until the owner asked how long to wait. Don't promise to continue on a signal you can't see. After a labelled PR, start one background wait on what the merge changes, such as a `curl` of the live page or `git ls-remote` of `main`, as #122's wait for the deploy did, and it wakes you. Polling CI itself stays off the table.

### 2026-11-07: Preloading the fonts bought nothing

Same-origin fonts in a small render-blocking stylesheet are found almost at once. With and without `rel="preload"`, `/` read the same 0.90s LCP, and CLS differed by 0.001. The preload also warned in the console, even on `/`, for a reason I didn't pin down. Measure before adding a hint.

### 2026-11-07: A green merge job can still have merged nothing

The first run of `Merge when green` passed and left its PR open for over an hour. The token couldn't read check statuses, the failed read came back empty, and the script took empty for "no label" and exited 0. An automation that exits cleanly when it can't see the state hides the failure, and here it also cost the owner the wait the job existed to remove. Make a failed read fail the job, and after a change like this, look at the result as well as the check.

### 2026-11-07: The owner was the slowest part of the pipeline, by our design

The owner pressed "check and merge" six times on one PR, ran commands sessions could have run, and got the same question from two sessions. Sessions can't wait for CI, each production step needed a paste, and every doubt became a stop. So a CI job merges labelled PRs, sessions run production through a rehearsed runbook, and they ask only what the owner alone can answer. The first three uses of each are worth watching. This replaces "the owner delegated S1's production steps, once".

### 2026-11-07: A good Lighthouse score hides what it doesn't test

Accessibility read 95 and SEO 100 on pages with no H1, and Lighthouse's only hint about the Email link on `/about` with no `href` was an SEO warning. It also said nothing about `/assets/*` at `max-age=0`, 200 responses for unknown URLs, or a count-up that can show "7+ years" mid-animation. Walk the page with the keyboard and read the response headers as well.

### 2026-11-07: A reply button isn't the action

The catch-up stalled for an hour because the owner pressed "Done" and "It finished" before anything had run. Those buttons were ours, they read like the step itself, and they sit right under the command. An uncached `api/health`, the main checkout and the terminal showed the truth each time, so nothing was run out of order. Don't offer a "done" button for a command: running it from its block sends the output to the session anyway. For a step in the browser, watch `api/health` in the background. Give one or two commands at a time, and check each result. Then read what the sequence needs beyond the commands: the owner had also forgotten the CMS password, which nothing had checked.

### 2026-11-07: The rehearsal predicted production exactly

14 migrations, 44 restored places and 20 expected values all matched the runbook on the first real run, and version 27 differed from 26 by exactly the expected values. That's what S2's restored copy bought. Rehearse the next production script the same way.

### 2026-11-07: `user:add` shows the password as it's typed

It's a plain readline prompt, and the owner typed it into the app's Terminal panel, which a session can read. The session didn't read that tab, and used `list_terminal_tabs` to see that the command had ended. Before reading a terminal, think about what was typed in it. Give that command for the Mac's Terminal app, and say why.

### 2026-11-07: An empty dump can be a dump in progress

`pg_dump --format=custom` creates its file first and writes it at the end, so 0 bytes doesn't mean it failed. Check for the process before saying so, and print only its pid and name, because the connection string is in its arguments.

### 2026-11-07: One constant had put zod on every page

`Logo.tsx` imported `NORAV_LOGO` from the package index, and zod's schemas can't be tree-shaken, so that one value put zod and every block schema in the entry chunk: 133 KB raw, 35 KB gzip. A comment in `src/content/index.ts` said it was being avoided, and nothing checked. It only surfaced because S3's new schemas went over the budget, and the source map showed why. When a budget trips, read the source map before raising the limit. Import a value from its own file, as `@norav/content-schema/brand`.

### 2026-11-07: The media library's 12 MB limit never held on Vercel

A function's request body stops at about 4.5 MB, and the platform answers past that before the route runs. Measured on production on 2026-11-07: 1 MB reached the route and got its 401, and 5 MB got `FUNCTION_PAYLOAD_TOO_LARGE` as plain text, which the form can't read as an error message. It looked fine locally, where there's no such limit. Anything that big now goes straight to Blob. Check a limit on the platform that enforces it.

### 2026-11-07: New defaulted fields on a published block change what publish writes

Publish keeps what the schema returns, so adding `context: ''` to the `*_detail` blocks would have added it to every published copy, and `content:catch-up` would have reported each one as `NOT expected`. That's one reason `case_study` is a new type. Before extending a published block, check what a publish then differs by. `.optional()` with no default adds nothing.

### 2026-11-07: Check a port before starting a private Postgres

Port 55432 was already held by a server another project's session left running on 3 Nov. `pg_ctl` failed, the script carried on, and `createdb` and the migrations ran happily on that server. Only a new `rehearsal` database was touched, and it's gone. Pick a port, check it's free, stop if `pg_ctl` fails, and check `show data_directory` before writing anything.

### 2026-11-06: Sessions merge their own PRs now, and nothing checks them

The owner decided this on 2026-11-06 (D20), and no longer reviews or merges PRs. That removes the last person looking before `main` deploys. GitHub won't help: `main` has no branch protection, because that needs GitHub Pro or a public repo, so `gh pr merge` works on a red PR, and auto-merge is off. Read the checks on the latest commit yourself, and pin the merge to that commit. `--match-head-commit` needs the full hash, and a short one fails.

A session also can't be told when CI passes. Auto-fix wakes it on failures and comments only, the app can refuse to turn it on, and sessions don't poll. So if CI is still running when the work is done, the merge waits for the next message, and the final message has to say that. Auto-merge would close this gap, but it's off here, and it needs the branch protection above.

### 2026-11-06: A green CI step can still have done nothing

"Keep the Lighthouse report" passed on its first run and saved nothing. `upload-artifact` skips hidden folders, and `if-no-files-found: ignore` told nobody. It only showed up by reading the run's log after the merge. Read the log of a new CI step on its first run, and don't use `ignore` on output you rely on.

### 2026-11-06: Publish validation checks shape, not truth

On a copy of production, the pending migrations put back 98.4%, TON, Staff, in production and every `[Placeholder`, and validation passed all of it. Nothing automatic stops a false claim from publishing. Compare `buildPublication()` with the latest publication, and read the difference.

### 2026-11-06: A cleanup script is only as good as the database it was written against

`content:honest` had never met production. It refused outright, because `home/bento_grid` and `contact/contact_cta` exist only in a local database built another way. With both names fixed it still left 34 hits, because it was written before the case-study copy mattered. A restored copy found this in minutes, where reading the script would not have. Rehearse any production script on a copy of production first.

### 2026-11-06: Going back to the publication beats correcting the copy

Correcting what the migrations wrote would have meant 70 reviewed edits, on rows S4 deletes and copy S5 replaces. Restoring the drafts from the latest publication needs no new copy and no review, and its success is checkable: the difference from the publication is empty, or it isn't.

### 2026-11-06: A Lighthouse number means nothing without its version

The same build read LCP 3.5s and score 84 on Lighthouse 12, and 1.58s and 99 on Lighthouse 13. Pin the version, and compare a number only with others from that version. `@lhci/cli` 0.16 brings 13 and needs Node 22, so CI gives that one step its own Node.

### 2026-11-06: A budget in the build would let a publish break a deploy

The Vercel build bakes whatever is published into the entry chunk, so a size check inside `npm run build` could fail a deploy because someone published content. It runs as a CI step on the committed snapshot instead. `content:check` stays out of CI for the same kind of reason: it would turn every open PR red after a publish.

### 2026-11-06: `pull:production` can't work while production is behind

It refuses unless both databases have the same migrations, and the embedded database applies all of them every time it opens. So it refused for as long as production sat on 17 of 31. Copy production with `pg_dump` until the catch-up has run.

### 2026-11-06: A migration count isn't a migration list

Production's "17 of 31" read as 0001–0017. It was 0001–0015, 0028 and 0030, and the difference decides whether publishing works at all. Publishing queries `posts`, which 0030 adds. Read `schema_migrations` instead of counting.

### 2026-11-06: Publishing releases every draft

Production drafts held a footer change from 22 Sep that nobody remembered, and publishing would have removed the terminal from the live site. Comparing `buildPublication()` with the latest publication shows what a publish will really do, and comparing each field's old value stopped the script before it wrote anything. Do both before any scripted edit.

### 2026-11-06: Searching for a claim doesn't find a fabricated number

`98.4` was also written as `984 / 10`. Latency was `Math.random()`, a "500 node" test added 40, a hit rate was a literal, and a counter showed 80% of each number until scrolled to, which read as "6+ years" in a screenshot. Read what a widget computes, and read the rendered page.

### 2026-11-06: A publish outside the CMS doesn't rebuild the site

The deploy hook URL exists only on the CMS project. A publish from anywhere else reports `not_configured`, so the old copy stays in the bundle and paints first until the next deploy.

### 2026-11-06: The session rules can't finish in one PR when a publish comes after the merge

"These updates go in the same PR" doesn't fit a session whose last stage runs after its merge. S1 needed a small second PR for state, the refreshed snapshot and cleanup. Expect the same in S3–S6, and rebake the snapshot in it.

### 2026-11-06: The owner delegated S1's production steps, once

The owner told the S1 session in chat to run the production steps and publish. That covers S1 only. The rule stands: sessions prepare and verify, and the owner runs production.

### 2026-11-05: Nothing counts until it's published

The September rebuild merged 21 PRs in three days and stopped before its copy or content reached production. Six weeks later the live site still had the old content. Publishing is now an early and repeated step, not the last one.

### 2026-11-05: `main` deploys, and production content can be far behind

Production had 17 of 31 migrations and content from 11 Sep while `main` kept moving. Code that merges has to work with what's published now, not with the local database. Check `https://cms.norav.dev/api/health` first.

### 2026-11-05: Text in a file named "honest" can still be wrong

`honest-content.data.mts` carries "92% test coverage" for a repo with no test files. Check claims against their source, including claims in files meant to fix claims.

### 2026-11-05: The tracker can lag or overclaim

In earlier projects, `STATE.md` claimed things were real that were stubs, and missed work that had shipped. The September checkbox plans here show 8 of 91 boxes ticked after most of that work merged. Read the code before believing any tracker, including this one.

### 2026-11-05: Tool notes

- Chrome's window stops at 500px wide, so `resize_window` can't reach 375px on the live site. Load each page in a 375px same-origin iframe instead: media queries follow the frame.
- A hidden browser pane reports `innerWidth` 0. Give it a size with `resize_window` before measuring anything.
- Headless Chrome also stops at 500px wide, so `--window-size=375` crops a wider layout and looks like overflow. Use Puppeteer's `setViewport` with `isMobile`, and `emulateMediaFeatures` for reduced motion.
- zsh treats an unquoted `--include=*.tsx` as a glob and stops with "no matches found", so a grep loop can print zeros that read as a clean result. Quote it, or put the script in a file and run it with `bash`. In `CLAUDE.md` since 2026-12-03.
- `preview_start` runs `.claude/launch.json` from the main checkout if the session moved into its worktree later. That serves an old `dist` with no error. Check the page's title, or `lsof` the port's working directory.
- The default shell is zsh, and unquoted variables don't split into words. `for x in $LIST` runs once. Pipe to `while read -r x` instead.
- zsh has no `PIPESTATUS`, so a piped command's exit code comes back blank. Check `$?` without the pipe. In `CLAUDE.md` since 2026-12-03.
- This machine runs Node 26, and CI runs 20. Gzip sizes differ by about 0.3% between them. Use `PATH="$HOME/.nvm/versions/node/v20.20.2/bin:$PATH"` to match CI. Since S13 (2026-12-05) CI runs 26 too, and Vercel builds both projects on 26 through `engines`, so the default Node matches. The Node 20 notes below are history.
- A private Postgres on macOS needs `LC_ALL=en_US.UTF-8`, or it stops with "postmaster became multithreaded during startup".
- A CMS script that imports `src/lib/db` statically crashes on Node 20 once `DATABASE_URL` is set: `tsx` can't resolve `pg` from there. Import it dynamically, as `pull-production.mts` and `catch-up.mts` do.
- Any edit in the worktree reloads the Vite page, because Tailwind watches it. Don't edit files while a browser check is running.
- That also covers the embedded database. `npm --prefix cms run seed`, `import` and `user:add` fail on Node 20 with "@electric-sql/pglite is not installed". Run them on this machine's default Node.
- `npm --prefix cms install` rewrites `cms/package-lock.json` on this machine. Restore it, and don't commit the noise.
- The anonymous PageSpeed API quota runs out. Run Lighthouse locally.
- Without `-L`, `curl` on `norav.dev` assets can return an empty body.
- `select version::text ... order by version` sorts as text, so 9 beats 26. Qualify it as `publications.version`.
- `cd` in one Bash call carries into the next. Use a subshell or an absolute path.
- Vercel previews sit behind Vercel sign-in. Check redirects on production after the merge, with `curl` without `-L`, and click any link that leaves the app (rule in `CLAUDE.md`).
- After a release and before the snapshot PR, a live page goes network-idle still showing the baked version, and swaps in the new one at its idle-time check. Wait for the new element (`page.waitForSelector`) before measuring it.
- Another project's Vite can already hold port 5173, and `.claude/launch.json` pins `site` to it. Check with `lsof -nP -iTCP:5173 -sTCP:LISTEN` before trusting what's on that port.
- `vite preview` now answers like Vercel, so a subpage hydrates its own file. Before S4's plugin it served the home page for every address, and hydration of subpages went untested.
- To check real hydration races, serve `dist` with lazy chunks held back 500 ms. Local chunks arrive too fast to expose them.
- `puppeteer-core` installed in the scratchpad, with `executablePath` set to the system Chrome, gives a true 375px mobile viewport, reduced-motion emulation and Tab key presses, on production too. It replaces the 375px iframe for anything but a quick look.
- A Vercel preview can be read in the owner's signed-in Chrome, with `fetch` from a tab on the preview. `vercel curl` would handle protection bypass by itself, so it may change the project's settings. Avoid it without a yes.
- The dev console is never empty: it logs web vitals and, with no local CMS, a refused connection to `localhost:3300`. For the empty-console check, use `npm run build` then `npm run preview`, which calls no CMS unless `VITE_CMS_URL` is set.
- A hidden browser pane throttles timers to about one a second, so a script that clicks a hundred times with short waits outlives the tool's 45 s limit and keeps running. Use `puppeteer-core` for anything with many steps.
- A worktree's `node_modules` can predate a dependency: `share-cards.test.ts` failed on a missing `satori` until `npm ci`. Run `npm ci` before the first test run in an old worktree. A rule in `CLAUDE.md` since 2026-12-03, when it happened a third time, in the main checkout.
- ECC's skill and agent lists cost about 45,000 tokens in every session (`claude plugin details ecc@ecc`). That is a fifth of a 200k window, so prefer a 1M-context model, and compact between phases.
- A headless `claude -p --model claude-haiku-5-5` run in a worktree is a cheap way to check what a new session loads: plugins, rules, settings `env`, hooks. One run cost about $0.01.
- A CMS script can run against a throwaway embedded database. `.pglite` and `db/migrations` resolve from the working directory. Run `<repo>/cms/node_modules/.bin/tsx <repo>/cms/scripts/<x>.mts` with `DATABASE_URL=` from a scratch `X/cms`, with `X/db` linked to the repo's `db/`. That leaves `cms/.pglite` and `cms/.env` alone. Python's `pty` module types into an interactive prompt like a person and records the screen.
- If another worktree's CMS answers on port 3300, `assertExclusiveLocalDb` refuses a scratch run even though that server holds its own `.pglite`. `lsof -a -p <pid> -d cwd` says whose server it is. A scratch preload passed with `NODE_OPTIONS=--import <file>`, which rejects `fetch` to `localhost:3300`, lets the run go on.
- A script that imports through `@/`, such as `release.mts`, needs `tsx --tsconfig <repo>/cms/tsconfig.json` when run from a scratch folder. `release --dry-run` there validates every block of every page in both languages, as publish does, so it checks what an import wrote.
- A scratch database starts empty: run `seed`, then `import`, then `release` for a version 1 (`import` refuses with "Run `npm run seed` first"). A `jsonb_set` on one row of `block_translations` then gives the next dry run something to compare. The session's permissions refuse deleting a scratch folder, even in the scratchpad: use a new folder name.
- The colour-class test reads SVG attribute names inside a TypeScript string as classes, such as `fill-opacity` in the drawn cover. They go in its `NOT_CLASSES`.
- A test that checks nothing was written outside a temp folder needs a parent folder of its own. Its red run writes the file into the shared system temp folder, and the green run then fails on that leftover.
- GateGuard refuses the first touch of every file, scratchpad files and new files included. The rule for it is in "ECC" in `CLAUDE.md`: in a batch, only the first edit of each file is refused, so resending the whole batch would apply the rest twice.
- The browser pane's `form_input` sets a `<select>` without firing React's `onChange`, and typing into a closed select does nothing. Set it with `HTMLSelectElement.prototype`'s `value` setter and dispatch a bubbling `change`. The CMS's section picker then still needs its Add button.
- An old worktree's `cms/.pglite` lags `main`: opening it applies the missing migrations, and its content can predate newer block types (no `case_study` there on 2026-12-03). To check the admin, make a test account with `npm --prefix cms run user:add -- --email qa@example.test --password "$(cat <scratch file>)"`, add a section for the check, and remove it afterwards.
- The CMS's `next dev` console always holds React DevTools and Fast Refresh lines. For the admin, "empty console" means no errors or warnings after a reload.
- To measure the frame an image holds before it loads, run a local server that accepts connections and never answers (a Python socket loop on a spare port). In the page, clone the figure, point the clone's `src` at that port, and compare its height with the loaded original's. Compare heights, not `top`: `getBoundingClientRect` includes the reveal's 8 px rise, and the reveal also logged a small layout shift on a first load at 375 px. A warm reload showed none.
- No Playwright is installed, so `page.route` isn't at hand. To hold one chunk back, run a 30-line Node proxy from the scratchpad in front of `site-built`, on its own port, that forwards everything and delays requests matching `/assets/projects-*.js`. Then read the page from the browser pane while the chunk waits: text, positions, a `MutationObserver` and buffered `layout-shift` entries. Load the same page with no delay as a control, because the reveal's 8 px rise moves elements either way.
- GateGuard's Bash gate wants the refused command sent again unchanged once the facts are given. A different command counts as a new first command and is refused too.
- `vercel inspect <deployment-id> --logs --scope noro97s-projects` prints a deployment's build log from the CLI on this machine, previews included. A PR's own previews show the Node version Vercel picked before anything merges. The IDs are in `gh pr checks`.
- A CMS test on PGlite with every migration applied has no published pages, because the content migrations do nothing on a database without a live hero. Insert the pages and blocks the test needs, as `publish-figure-sizes.test.ts` does.
- To load a page under reduced motion in the chrome-devtools MCP, give `navigate_page` an `initScript` that replaces `window.matchMedia` for `prefers-reduced-motion` with a plain object (`matches`, `media`, no-op listeners). `MediaQueryList.matches` has only a getter, so assigning it throws before the app starts, and the page never hydrates.
- The VS Code extension has no `set_monitor`, as it has no `start_session`, so Auto-fix can't be turned on there. After labelling a PR, one wait on `gh pr view <n> --json state` until it says MERGED stands in for it.
- To tell whether a PR moved the first paint, compare the entry it built with the one before it. `gh run view <id> --log | grep -F '[size]'` prints the entry `size:check` measured on that CI run, and Vite's `dist/index.html` line beside it gives the page. After S16, `/ru/` read 1.02 s live on an entry and page of exactly the size S15 shipped.
- To tell a font swap from a hydration shift, observe `layout-shift` with its `sources` from a CDP script (`Page.addScriptToEvaluateOnNewDocument`) and compare each entry's `startTime` with `document.fonts.ready`. S20's one new shift on `/contact`, 0.00003, landed with the fonts at 65 ms cold and 21 ms cached, on a text node after a label whose width the swap changes.
- INP had no recorded baseline. A `PerformanceObserver` on `{ type: 'event', durationThreshold: 16 }` in the same CDP click script gives each input's duration, and running that script against norav.dev, which serves `main`, gives the baseline for the same clicks. Its resolution is 8 ms, and the first run after Chrome starts reads high, so repeat it.
- To see a CMS field the migration adds before it is published, patch its copy into `src/content/snapshot.{en,ru}.json` from a scratch script that keeps the originals, build, check, and restore. Every build also rewrites `public/sitemap.xml`'s `lastmod`; restore it with `git show HEAD:public/sitemap.xml > public/sitemap.xml` before committing, as the snapshot PRs leave it out.
- `motion:check` over five paths plain, then two held, outlasted three review agents run one after another. Start it in the background before the reviews, and don't rebuild `dist` until it exits.

- The admin's Preview builds from published pages only (`buildPublication` filters `status = 'published'`). To preview a block no live page places, create a local page through the local CMS's own API (`POST /api/admin/pages` with `status: 'published'`) and add the section there; Preview then opens it on `localhost:5173` with the token in the fragment. A2's `setup-composer.mjs` in its scratchpad did that, signed in from a script with the local test account.
- A lazy component's words in `common.json` are entry bytes, like any JSON the first page imports. The Composer's lightbox keeps its two languages in its own chunk, as the diagrams' labels do, which gave the entry back about 60 bytes of gzip.
- `npm --prefix cms run user:add` refuses while anything answers on :3300 (`assertExclusiveLocalDb` probes that port), even another worktree's CMS with a database of its own. A5 started its CMS with `dev:local -- -p 3301` from a temporary `launch.json` entry (a `sh -c` command there fails with code 126) and made the local account with a scratch copy of create-user's steps against the worktree's `cms/.pglite`.
- A deploy right after a release can bake the version before it. The build fetched "latest" through the CDN, which serves the previous version for up to ten minutes. #245 stops that, but the lesson holds: after a snapshot PR deploys, read `norav.dev/content-version.json` before you trust the pages. And drop a fallback, such as a rewrite, only in a change whose deploy you check at once.
- Vercel's edge cache starts empty after each deploy, and Lighthouse estimates the site's server latency from every request the page makes, then adds it to the document's simulated first byte. A page whose assets are still cold reads 50–150 ms slower: `/ru/` read 1.13 s right after a deploy and 0.99 s with its assets warmed. Read `network-server-latency` for norav.dev in the report before blaming the page.
- `select version::text … order by version` sorts the text column, so 9 comes after 63: `ORDER BY` takes an output column's name before the table's. Write `order by publications.version`. The manifest route was fixed for this once and two later queries repeated it, unseen by tests that never made ten versions.
- A migration that removes or swaps items in a list can't match Russian by value: most Russian rows hold only their words, by place, with an empty picture. Take the places from the English row and change both languages there (0078). Seed the test the same way, and read the dry run's "Russian may be behind English".
- A script that drags along the very direction the code computes proves only that the code agrees with itself. Take It Apart passed every story and still ignored a pull in any other direction. Move the pointer as a person would: from many points, in eight directions, and require an answer to each.

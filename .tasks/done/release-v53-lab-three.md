# Version 53: MODULOR, aero and Hands-free join the Lab (2026-12-15)

**What changed.**
- The owner approved the three exhibits' copy. creative-lab#20 (MODULOR), #21 (aero, a0bd0ec) and #22 (Hands-free, 4f9fd3f) merged, and the Lab's deploy of 4f9fd3f succeeded.
- norav#247 merged as 61a181f, and both Vercel deploys succeeded. It brought:
  - migration 0068: a `lab` row and a `lab/<id>` page for each exhibit, under Projects, between QR Tree and the games. Names and lines are byte for byte from the Lab's catalog at 4f9fd3f, English only;
  - the three posters, the Lab's own at 4f9fd3f, as `-v1`;
  - the frame's camera for Hands-free only. Every other frame says `camera 'none'`, which closes the gap version 52 left. `docs/plan/lab.md` records the contract.
- The runbook:
  - a backup, `-v53`;
  - a fresh rehearsal: compared by slug with version 52, each language gains three pages and three rows and nothing else. The dry run's 736 changes are the page list shifting by index;
  - 0068 migrated on production (68 migrations);
  - production's dry run equal to the rehearsal, UUIDs masked;
  - version 53 released at 14:23:59 UTC, checksum 16e550a7…
- norav#248 baked 53 and merged as 48bd7cf. `content-version.json` read 53 once it deployed.

**Checked.**
- Before each PR: `tsc`, lint, 1627 tests, the build, `size:check`, `chunks:check`, and `npm --prefix db test` (477). For #248, `prerender:check` too (42 routes).
- Live at 1440 and 375 px, in a clean, emulated browser, console empty on every page and nothing wider than the viewport:
  - `/lab`: 13 cards, all 13 posters loading;
  - Modular Type Poster, Lift & Drag Tunnel and Hands-free, each running in its frame with no Lab header;
  - Hands-free's Start camera opened the browser's camera prompt from inside the frame. Its model and WebAssembly came from `norav.dev/lab/assets/`. The camera was not granted;
  - globe's frame refused the camera at once (`NotAllowedError`).
- `/ru/lab/<id>` redirects to `/lab/`. `/lab/nope` is a 404. The sitemap lists the three pages.

**Left.**
- The Russian content has 512 bytes of gzip left (33,488 of 34,000), and 2.9 KB raw. An exhibit, page and row, adds about 270 bytes gzip, so one more fits and two don't. The fix is to leave out of the Russian snapshot the English Lab pages, which no Russian address shows, since `/ru/lab` redirects: that frees about 2.2 KB gzip and 6.4 KB raw.
- Once, the automation browser landed on `/about`, scrolled down, a few seconds after a scripted click on a card. Four more tries, scripted and real clicks, went to the exhibit's page at the top. Cause unknown.
- The microphone still reaches every frame. Only avatar listens, and `WATCHES` could hold it to avatar the same way the camera is held.

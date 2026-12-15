# Version 52: the Lab's pages go live (2026-12-15)

**What changed.**
- The owner approved the six questions on the Lab pages ("Да, все 6") and the current posters, relayed by the hub.
- creative-lab#19 merged as 1b29154: the Lab's embed mode. Its Vercel deploy succeeded, and its bundle carries the `norav-lab` channel.
- norav#243 merged as 6b115e3. "Vercel – norav" and "Vercel – norav-cms" both succeeded; `/lab/embed` then answered from the Lab.
- The runbook ran in full:
  - a backup, `-v52`;
  - a rehearsal from it: 404 changes, identical with UUIDs masked to the one read before the merge;
  - 0067 migrated on production (67 migrations);
  - production's dry run equal to the rehearsal, UUIDs masked;
  - version 52 released at 12:27 UTC, checksum 1434849b…, note "The Lab's pages are pages of the site, with the Lab's current posters (0067)".
- This PR bakes version 52 and drops the transitional `/lab` and `/lab/(.*)` rewrites. `vercel.json` now sends only the frame's paths to the Lab.

**Incident, 12:36–12:49 UTC.** #244's deploy (896bddf) served `/lab` and every exhibit page as 404.
- Its build ran eight minutes after the release. `fetch-content.mjs` asked the CMS for "latest", and the CDN answered with the stale version 51 (`s-maxage=60, stale-while-revalidate=600`). That overwrote the committed 52, so the build had no Lab pages, and #244 had dropped the rewrites.
- #245 (cd82166): the request now carries `&fresh=<now>` to miss the cache, and a reply older than the committed snapshot is never baked. Its deploy brought `/lab` back, with `content-version.json` at 52.
- The runbook's "Check the result" now reads `content-version.json` after the snapshot PR deploys.

**Checked.**
- Before #244: `tsc`, lint, 1625 tests, the build, `size:check` (entry 195 bytes gzip left; ru content 32.5 of 34 KB), `chunks:check`, `prerender:check` (39 routes).
- Live after #245, at 1440 and 375 px in a clean, emulated browser, console empty on every page and nothing wider than the viewport:
  - `/lab`: the site's header and footer, three groups, 10 cards, nine on `-v2` posters and qr-tree on `-v1`;
  - globe running in its frame, with no Lab header or footer;
  - avatar, its frame allowing the microphone;
  - legal in full screen: the cover dialog over the header, focus on Exit, all restored after Exit;
  - 2048 at 1440 and Blast Haulers at 375.
- `/lab/nope` is a 404 and `/ru/lab` redirects to `/lab/`.
- The automation browser doesn't grant real full screen, so the check saw the cover fallback, as designed.

**Left.**
- The frame's `allow` leaves out `camera`, but a same-origin frame gets it by default, so the exhibits can ask for the camera anyway. A `Permissions-Policy` header on `/lab/embed` would hold it back until Hands-free ships.
- Camera's search title reads "Optic Lab — Lab", by the approved pattern. Its listing is editable in page settings if the owner wants it otherwise.
- The Russian snapshot carries the English Lab pages: about 1.4 KB gzip of headroom is left for `ru` content. The publish could leave out pages a locale redirects.
- The Lab's standalone deploy still has its own copies of the site's header and footer. It could redirect to norav.dev.
- The `-v1` posters and clips can go once no published version names them. New hover clips, if wanted, are recorded from the current exhibits.

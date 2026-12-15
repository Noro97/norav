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

**Checked.** See this PR for the check run, and the live check after its deploy.

**Left.**
- Camera's search title reads "Optic Lab — Lab", by the approved pattern. Its listing is editable in page settings if the owner wants it otherwise.
- The Russian snapshot carries the English Lab pages: about 1.4 KB gzip of headroom is left for `ru` content. The publish could leave out pages a locale redirects.
- The Lab's standalone deploy still has its own copies of the site's header and footer. It could redirect to norav.dev.
- The `-v1` posters and clips can go once no published version names them. New hover clips, if wanted, are recorded from the current exhibits.

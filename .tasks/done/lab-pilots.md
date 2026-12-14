# The Lab's pilots: legal and QR Tree

**Status:** done, 2026-12-14. Both are merged in creative-lab with the owner's yes on their copy. Legal is live. QR Tree waits for the Lab's next deploy. Vercel refused the deploy of #10's merge with "Deployment rate limited — retry in 24 hours". That limit covers the whole account: norav's #233 deployed 18 seconds earlier.

**What changed.**
- **Legal** (creative-lab [#9](https://github.com/Noro97/creative-lab/pull/9)). With contracts on, a streamed answer no longer moves the page. The status bar shows the layout shift the browser measured with the Layout Instability API.
- **QR Tree** (creative-lab [#10](https://github.com/Noro97/creative-lab/pull/10)) is a new exhibit:
  - Type a link and a voxel tree regrows. Seen from above, its crown is the code, with leaves for the dark modules and blossom for the light ones.
  - Downloads: SVG, and PNG at 1024 or 2048 px.
  - Its tests decode every render back to the link: at levels L, M, Q and H, with all eight masks, and in each file.
  - Every colour pair holds at least 4.5:1 contrast.
  - Without WebGL the code is drawn flat.
- **Public list.** It now has eleven exhibits, and the Lab's checks allow up to 15.
- **This repo.** `docs/plan/lab.md` lists the eleven exhibits and the pilots' state.

**Checked.**
- **creative-lab.** Its checks passed on both PRs. Screenshots of QR Tree's top view, taken from the public build at 375 to 1600 px, decode.
- **Live.** `norav.dev/lab/#legal` at 1440 and 375 px: empty console, layout shift 0.000.
- **Lighthouse,** mobile, median of 3:
  - legal, live: performance 91, LCP 2.91 s, CLS 0.017, TBT 201 ms;
  - QR Tree, on the Lab's public build served locally: performance 90, LCP 3.69 s, CLS 0.017, TBT 14 ms.
- **QR Tree's LCP.** The LCP element is the intro text. It waits for the Three.js chunk, because the panel and the scene load together.
- **Here.** The session's checks.

**Left.**
- **The Lab's next deploy,** once Vercel allows it: either create a deployment of creative-lab `main` in Vercel, or make the next merge. Then check `norav.dev/lab/#qr-tree` at 1440 and 375 px, and scan its top view with a phone.
- **QR Tree:**
  - Load the scene after the panel, so the text appears before Three.js arrives.
  - P1 from its brief: an in-browser scan check, a print-size hint, and more palettes.
- **Next in the plan:** the other Projects.

# The Lab's tails, and version 54 (2026-12-15)

**What changed.**
- norav#251 (9e50a54):
  - The CMS follows #250's `isServedIn` in the Translations screen, the publish dialog's warnings, drift and Russian preview addresses. Copy-back no longer writes English over a Russian translation of a Lab section; its test fails without the change.
  - Only avatar's frame gets the microphone (`LISTENS` in `LabExhibit.tsx`, as `WATCHES` gives Hands-free the camera).
- creative-lab#24 (977c2d5):
  - legal and QR Tree load Pixi and three.js after the first paint. A named re-export (`streamPixi.ts`) keeps the shared pixi chunk at 175 KB gzip; a bare `import("pixi.js")` made it 258.
  - Pixi's hidden accessibility button is off in all five Pixi exhibits.
  - tactile-glitch releases its filter's input texture before a resize or destroy, which ends the BindGroup warning.
  - A top-level visit to `creative-lab-rho.vercel.app` goes to norav.dev.
- Version 54 went out by the runbook at 16:13:52 UTC: Russian without the Lab's 14 pages. norav#252 (242d52a) baked it, and `content-version.json` read 54 after its deploy. The backup went to the Trash.

**Checked.**
- Mobile LCP, measured as #15 and #16 did (412×823, CPU 4×, slow 4G, 10 runs interleaved): legal 3.42 → 2.10 s, QR Tree 2.84 → 1.61 s. globe and axiom are unchanged.
- Live:
  - `/lab/legal`, `/lab/qr-tree` and `/lab/globe` at 375 and 1440: the frame draws, the console is empty, nothing is wider than the window.
  - Frame permissions: avatar `microphone`, hands-free `camera`, globe both `'none'`.
  - `creative-lab-rho.vercel.app/lab/#legal` lands on `/lab/legal`.
- Version 54: the rehearsal on a copy and production's dry run gave the same 14 changes and checksum. `health` reads 54. The public content gives Russian 14 pages, 0 of the Lab's, and 13 `lab` rows.
- Both repos' checks, and Lab CI with `build:lab` and `check:lab`.
- The `/about` jump, by CDP against norav.dev, 13 cards at 375 and 1440: 0 of 78 at full CPU. At 4× CPU it happened only with Back/Forward ×5, 120 ms apart, starting about 700 ms after the tap. No `history.*` call came from the page or the frame.

**Left.**
- English content now has the least room: 5,987 bytes of gzip.
- The Lab's `-v1` posters and clips can go once no published version names them.

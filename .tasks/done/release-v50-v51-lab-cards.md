# Versions 50 and 51: the Lab cards (2026-12-15)

**What changed.**
- No drafts were pending. On a copy of production, version 49's drafts gave 0 changes and its checksum. Left unpublished, as before: the hidden `testimonials` section on /work (placeholder quotes), the `automation` draft page (no sections, and a search listing claiming production n8n, which "Do not use" bans), the archived `experience` and `skills` pages, and the 5 hidden menu rows that lead to them.
- Migration 0065 gives the `lab` rows the names and card lines of Creative-Lab's catalog (its main at e9c64bc), in English, with Russian kept and marked behind. Thermal is Heat Island Sandbox, globe Bottleneck Globe and avatar Voice State Cloud, each with a new line; camera and legal get new lines. qr-tree and web3 are new rows, in English, with posters from the Lab's public build in `public/assets/lab/`. tactile-glitch's line in the catalog is shorter, but it wasn't on the approved list, so it's unchanged.
- A `lab` line may be 200 characters, not 160: the approved lines for camera (163) and axiom (165) were longer than the admin would save.
- Version 50 ("Pending drafts and the Lab cards", 10:49 UTC, f015b57e…) published 0065.
- web3's name says Web3, which "Do not use" bans, as 0036 had found. The `banned-claims` test caught it in the snapshot after the release. The hub decided to hide the row: migration 0066 sets `is_visible = false`, and version 51 ("The web3 card is hidden", 10:56 UTC, 3f062212…) published that. The row stays in the CMS. The guard lets off its Web3 pattern in 0065 and 0066 only, since 0065 has run on production and 0066 names the row to hide it.

**Checked.**
- Backups `-v50` and `-v51`, each restored into a private Postgres on 55440. The rehearsal dry runs matched production's, line for line with UUIDs masked for 0065's inserts (62 changes, all in `lab`), and with the same checksum for 0066 (62 changes, the web3 row leaving).
- `/api/health`: 66 migrations, version 51. Version 51's content has no "web3".
- `/` and `/ru/` on norav.dev at 1440 and 375 px: consoles empty, no sideways scroll, no broken image. No page draws the `lab` rows.
- tsc, lint, the site's tests, build, size and chunks; the schema, content-schema and CMS tests.

**Left.**
- The Russian lines for thermal, globe, camera, avatar, legal and axiom are behind English, and qr-tree has none: the owner's to write.
- tactile-glitch's shorter line, if the owner wants it.
- Showing web3 would take the owner changing the rule in facts.md first.
- The `lab` posters for thermal, globe and avatar are captures of the exhibits before their rebuild.

# Speed step 2, first-screen styles inline: measured, not shipped (2026-12-17)

The owner asked for step 2 (`.tasks/done/live-warm-all.md`): put only the first screen's styles in the head and load the rest after the paint. Measured on the current build before building it into the prerender, and it doesn't move Lighthouse's LCP, so nothing changed in the code.

**How it was measured.** A trial copy of `dist` where each text page's `<style>` kept only the rules its own markup matches (postcss and jsdom; the hover and focus states kept), and the site stylesheet loaded as `media="print"`, switched on load. One local server served either copy, gzipped, picked per run, and Lighthouse 13.8's mobile preset ran them alternately, so both read the same server.

| `/ru/` | Page, gzip | LCP, 6 runs each |
| --- | --- | --- |
| Today, whole stylesheet in the head | 30.6 KB | 793–806 ms |
| Only the page's own rules in the head | 22.5 KB | 793–803 ms |
| Probe: no styles at all | 12.9 KB | 623–629 ms |

`/` read 755–782 ms against 781–783, five runs each.

**Why.** Lantern sends the document in TCP slow-start windows: about 14.6 KB in the first round trip, about 29 more in the second. 30.6 and 22.5 KB both take two, so the estimate is the same; only a page that fits the first one paints earlier, by about 170 ms. That leaves about 1.7 KB of gzip for styles on `/ru/`, whose markup alone is 12.9 KB. The rules for only the header and the hero are 7.6 KB: the font faces, `@property` and the theme's variables are most of it.

**What would move it.** A page under about 14.6 KB with its first screen's styles in it, which means cutting about 6 KB of markup as well as the styles. The heaviest parts of `/ru/`'s markup: the footer 4.2 KB, the header 2.2, the 18 inline icons 2.9 together. That changes what the prerender writes, so it is the owner's call, against `/ru/`'s live 1.02 s and `/`'s 0.99 s.

**Decision.** The owner kept it as it is (2026-12-17, «Нет, оставить так»). The speed work ends here unless the markup changes for another reason.

# measure:live warms every file of the page (2026-12-16)

The owner approved it through the hub («Да, оба»). It is the first of two speed steps. The second puts only the first-screen styles inline, after the usage reset at 11:00 UTC on 2026-12-17.

**What changed.** `measure:live` used to fetch each page's document once before measuring. Now Lighthouse loads each page once, and that run isn't counted. The edge then holds every file the page fetches: scripts, styles, fonts, images and later chunks. The D11 row in `docs/plan/README.md` records this.

**Checked.** At 17:32 UTC the live site was still #267. The warm-up ran one uncounted run per page and then five counted runs:

| Page | LCP | First byte |
| --- | --- | --- |
| `/` | 0.99 s | 87 ms |
| `/ru/` | 1.02 s | 86 ms |

Warming every file doesn't bring `/ru/` under 1.00 s. The margin has to come from step 2.

**Left.** Step 2, then at least two live readings each of `/` and `/ru/` after its release.

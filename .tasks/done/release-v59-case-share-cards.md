# Version 59: case studies share their lead screenshots (2026-12-16)

**What changed.**
- norav#263 (72f32e4) brought migration 0073. Yerkir, Nova Prism, norav.dev and Yerevan Hood name a link-preview image in both listings: a 1200×630 JPEG cut from the case's first figure (`public/assets/share/<case>-v1.jpg`, 51–119 KB), described by that figure's approved alt. Yerkir's is cut from the top, so the agency's menu shows. Proof keeps the drawn card until it has screenshots.
- The images are JPEGs of the exact size because link previews drop WebP and the CMS refuses it as a share image. They sit outside `assets/case-studies`, whose stills `images:sizes` measures, and outside `/og`, where the build draws its cards.
- norav#264: a case card's screenshot carries a `srcset` of 800 and 1440 px cuts (`cardSrcSet`), so a phone downloads about 240 KB less on `/` and `/ru/`.
- Yerkir's "containers behind Cloudflare" stays: it is in the owner-approved facts row of 2026-12-14.

**Checked.**
- Schema tests (519), the site's tests, and a build with 0073's listings patched in: the case pages' `og:image` is their JPEG, with the figure's alt and no size tags.
- Production: backup at version 58, rehearsal equal to the production dry run (32 changes, checksum 2efc78ac…), 0073 applied (73 migrations), version 59 out at 13:57:31 UTC.

**`/ru/`'s live LCP.**
- Lighthouse's simulated LCP here is 600 ms, plus the server latency it estimates for norav.dev from every request the page makes, plus 340–390 ms for the document and its render.
- Vercel's edge cache starts empty after each deploy. A cold asset waits about 200 ms against about 70 ms warm, and the estimate rises with it.
- `/ru/` has seven files only Russian visitors fetch: two copy chunks, the strings chunk and four Cyrillic fonts. They stay cold longer, and its runs estimated 48–169 ms where `/`'s estimated 39–40 ms. That is the 1.00–1.13 s.
- With every asset warmed first, `/ru/` estimated 27–42 ms and read 992, 997 and 1018 ms. `/` read 977, 984 and 1016 ms.
- So both pages sit at about 1.0 s even warm. Margin needs the document smaller: 32 KB gzip, of which 17.3 KB is the inlined stylesheet. That decision went to the owner.

**Left.**
- `/ru/`'s margin: the owner's call between warming the page's assets in `measure:live` and a smaller inlined stylesheet.
- The Yerkir redesign and CRM shots after the owner's `make db-pull`, and Proof's screenshots.

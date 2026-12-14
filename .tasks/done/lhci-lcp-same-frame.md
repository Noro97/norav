# CI's Lighthouse LCP flake

**Status:** 2026-12-14.

**Cause.** Lighthouse 13.6's simulated LCP. For a text LCP it uses the FCP's graph only when the trace's `largestContentfulPaint::Candidate` and `firstContentfulPaint` timestamps are equal. Chrome sometimes stamps the FCP 1 µs early for the same frame, and then Lighthouse counts every request that finished before the paint. On `vite preview` that is the fonts, the entry, the snapshot and the card images, about 68 ms in, so the run reads 2.5–3.0 s while its FCP stays at about 0.82 s.

- In the 60 runs of B1's and B2's failing CI runs (both attempts each), the 4 slow runs (2515–3007 ms on `/`, `/work/proof` and `/about`) are exactly the 4 whose LCP timestamp is 1 µs after the FCP's. None of the 56 with equal timestamps is slow.
- Reproduced from a saved trace of `/`: moving only the FCP event 1 µs earlier took Lighthouse 13.6.0 from 753 to 3004 ms (CI read 3007) and performance from 1.00 to 0.95. Lighthouse 13.8.0 read 753 for both traces.
- Upstream fixed it in `@paulirish/trace_engine` 0.0.71, shipped in Lighthouse 13.8.0 (2026-12-09): same frame now means within 10 µs, citing crbug.com/583885865.

**Changed.**
- CI runs `@lhci/cli@0.17.0`, which pins Lighthouse 13.8.0, in place of 0.16.0 and 13.6.0. `measure:live` and "Checking motion" in `docs/DESIGN_SYSTEM.md` use the same version.
- `lighthouserc.json` is unchanged: no limit and no aggregation moved.
- "Measuring LCP" in `docs/DESIGN_SYSTEM.md` says how to recognise the flip.

**Checked.**
- 21 saved traces of the five CI routes, gathered by either version on `site-built`, scored the same under 13.6 and 13.8: FCP, LCP, CLS, TBT and every category.
- `@lhci/cli@0.17.0 autorun` with the repo's `lighthouserc.json` on this branch's build.
- tsc, lint, tests (1413), build, `size:check`, `chunks:check`, `prerender:check`. No page changed, so there was nothing to look at in a browser.

**Left.** The first run of the job (always `/`) is a cold Chrome: about 3.7 s of main-thread work against 0.9, so 1.01–1.06 s. `median-run` never picks it, since its FCP is the outlier. Switching the assertions to `median` would make it count.

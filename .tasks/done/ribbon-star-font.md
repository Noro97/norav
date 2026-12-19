# The ribbon's star and the first paint, 2026-12-19

After the robot's deploy `measure:live` read `/` 0.98 s and `/ru/` 1.04 s, past D11's 1.00 s. The owner asked why. On 2026-12-17 they had kept `/ru/` at 1.02 s.

- **How it was found:** six builds, from before the ribbon to now, on one local server, Lighthouse in turn, six runs each on `/ru/`. 790 to 794 ms before the ribbon (#297), 812 to 819 from it on. The cards, the squircles, the badge and the robot added nothing.
- **Why:** "✦" is in none of our fonts, so the browser searched the system's before the first paint. Less text on the curve changed nothing; without the star the cost was gone.
- **The fix:** `.wave svg` names the fonts that have it, "Zapf Dingbats" (which the Mac drew it with already) and "Segoe UI Symbol". Four runs each: `/ru/` 813 to 794 ms, `/` 802 to 783. The ribbon's text is the same length to a hundredth of a unit.
- **Not known:** Android has no font to name for it, so it may still search there. Measured on the Mac only.
- **Live, after the deploy:** `measure:live` read `/` 0.97 s and `/ru/` 1.11 s, a minute after the release. 14 more runs of `/ru/`, with the edge warm, gave 0.97 to 1.21 s, median 1.02 s, where it stood on 2026-12-17. The spread follows Lighthouse's `network-server-latency` for norav.dev, 15 to 237 ms (correlation 0.90), not the page. Drawing five of those runs at random puts the median past 1.00 s half the time, so one reading on either side of the limit says little, the 1.04 s that started this included.
- At Lighthouse's 412 × 823 the LCP element is now the ribbon's text, painted in the first frame.

# S13: Guardrails and room

You're putting in the checks every later Milestone 3 session needs to prove it broke nothing, and winning back room in the entry chunk. A visitor sees no change. Reply in whichever language the owner writes in.

## 1. Read first

- `CLAUDE.md`, `.tasks/STATE.md` (Production, Entry bundle, the Tech debt register), `.tasks/RETRO.md`, especially its tool notes on headless Chrome
- `docs/plan/README.md`: D11, the Milestone 3 rules and the Definition of done
- `docs/plan/milestone-3.md`: "Where the project stands", "Improvements, ranked" (rows 1–3) and "Risks"
- `scripts/check-bundle-size.mjs`, `lighthouserc.json`, `.github/workflows/ci.yml`, `src/i18n/index.ts`

## 2. Where we are

- CI runs Node 20 for the site and CMS jobs and Node 22 for Lighthouse (`ci.yml`). There's no `engines` field and no `.nvmrc`. Vercel deprecated Node 20 on 2026-10-01. The Lab runs 26.
- Entry JS is 105.0–105.6 KB gzip of 106. A local build on Node 26 reads 324.0 KB raw, over the 323 KB limit, while Node 20 reads about 322.
- `i18n/index.ts` puts the `common`, `projects` and `terminal` namespaces in the entry. On their own, `projects.json` gzips to about 2.0 KB and `terminal.json` to about 1.0 KB. `projects` is read by the case study, the video player and the widgets; `terminal` by the footer terminal.
- Lighthouse CI checks `/` only, median of 3, and fails LCP above 1.5 s. `/work/norav` says the home page's LCP is under a second; live medians have been 0.92–0.95 s. Nothing turns red between 1.0 and 1.5 s.
- No lazy chunk has a budget.
- Confetti in `ProductDetailModal.tsx` fires under reduced motion.
- Unused: the CSS for `marquee`, `bento-glow`, `dash-flow` and `cursor-blink`; the 15 SVGs in `public/assets/illustrations/`; `scripts/generate-illustrations.mjs` and its `illustrations` script.

## 3. Goal and principles

- Later sessions can add visuals in lazy chunks and prove they didn't cost the first paint.
- The entry chunk gets lighter, and stays lighter: what leaves it can't creep back.
- Numbers are measured, never assumed. A baseline goes in `STATE.md` before anything changes.

## 4. Reference

- **ECC:** plan with `ecc:planner`, build with `tdd-workflow`, check with `verification-loop`, review with `/ecc:code-review` and `/ecc:react-review`.
- **Skills:** `core-web-vitals` and `performance` for the measurements, `web-quality-audit` for the baseline.
- Headless Chrome: `puppeteer-core` in the scratchpad with the system Chrome, as `RETRO.md`'s tool notes describe. Lighthouse runs as CI runs it, `npx -y @lhci/cli@0.16.0`, which needs Node 22 or later.

## 5. Rules

"Session rules" and "Milestone 3 rules" in `docs/plan/README.md` apply. Nothing in this session runs on production. The owner approved the deletions in task 8 with the plan on 2026-12-04 (G4). Setting Node in Vercel's project settings is the owner's (G6): you change only what the repository says.

## 6. Tasks in order

1. **Baseline.** On `main` before any change: entry and content sizes on Node 20 and on Node 26; Lighthouse, mobile preset, median of 3, on `/`, `/ru/`, `/work/norav` and `/about`, both on `site-built` and on the live site. Explain the 2 KB raw difference between the two Node versions before you set any budget. Record it all in `STATE.md`.
2. **Node.** `"engines": { "node": "26.x" }` in the root, `cms/` and `db/` `package.json`, a `.nvmrc` of 26, and `node-version: 26` in every `ci.yml` job. Run every command in `CLAUDE.md` on 26. If something can't work on 26 within this session, use 24 and record why. After the merge, read the Vercel deploy logs for both projects to confirm the version they used. If either ignores `engines`, put Vercel's Node setting in the owner's open items.
3. **Room in the entry.** Load `projects` and `terminal` with the chunks that read them, not in the entry. A prerendered page that shows their strings must have them before it hydrates, as `loadLanguage` does for Russian, so hydration matches the HTML. Tests first: the entry chunk holds no key from either namespace, and `/work/norav`, `/work/proof`, `/ru/work/norav` and the terminal render their strings with no hydration warning.
4. **Import guard.** A check that reads the build's manifest and fails when the entry's static imports reach a module that belongs in a lazy chunk: `src/diagrams/`, `src/gl/`, the lazy half of `src/motion/`, the two moved namespaces, framer-motion, Leaflet and canvas-confetti. Turn the manifest on if it's off. Its logic lives in a module with a test, and the script only reads, checks and prints.
5. **Budgets.** Lower the entry's JS limits to the new measure plus 1.5 KB gzip and the raw equivalent, so Milestone 3's visuals have to go to lazy chunks. Give each lazy chunk a budget from the manifest: motion at most 3 KB gzip, diagrams 12, gl 8, any other lazy chunk 40. Name the chunks so the check can find them. A session that needs more raises a limit in its own PR and says why.
6. **Live LCP.** `npm run measure:live`: Lighthouse with the mobile preset, a median of at least 3 runs, on `https://norav.dev/` and `https://norav.dev/ru/`, printing each median and failing above 1.0 s. The median and threshold logic has a test.
7. **Lighthouse CI.** Add `/ru/`, `/work/norav` and `/about` to `lighthouserc.json`. Set the LCP assertion for `/` from CI's own median on the runner, read from at least five runs' `lighthouse` artifacts, at the median plus a margin you record, no higher than 1.2 s. Set the other routes' LCP from their medians the same way. All four keep 0.95 in every category.
8. **Small fixes.** Tests first. Confetti doesn't fire under reduced motion. Delete the four unused CSS animations once a search of `src/`, `index.html` and the CMS's published content finds no user. Delete `public/assets/illustrations/`, `scripts/generate-illustrations.mjs` and the `illustrations` script.
9. **Check.** `verification-loop`, then `site-built` at 1440 and 375 px in English and Russian with an empty console. Then open the PR.

## 7. At the end

- Move the task file to `.tasks/done/`, with the baseline and the new budgets. Update `STATE.md`: the Entry bundle section, the Node version, and the Tech debt entries this closes. Add to `RETRO.md` anything the next session should know.
- Run `/ecc:learn-eval` and send each result to its home ("Every session keeps state" in `README.md`).
- If what you found changes S14, edit `prompts/S14-motion-system.md` in this PR.
- Open the PR with `merge-when-green` and turn Auto-fix on. After the merge, run `npm run measure:live` and record the result.
- Start S14 as D24 says, with the line `Read docs/plan/prompts/S14-motion-system.md and follow it.`

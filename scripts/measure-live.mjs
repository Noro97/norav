#!/usr/bin/env node
// =============================================================================
// Lighthouse against production: the median LCP of five runs on the English and
// Russian home pages, against D11's 1.0 s. CI measures a local server, which can't
// prove the target on the real network and edge; this can. Run it after a deploy
// that could move the first paint, and record what it prints in .tasks/STATE.md.
//
// Lighthouse's own defaults: a mobile device on a simulated slow 4G, the setting
// behind every baseline in STATE.md, with the @lhci/cli version CI runs.
//
// Each page is fetched once first and not measured. The first request after a quiet
// spell meets a cold edge cache (on 2026-12-05, 380 to 490 ms to the first byte
// against 85 to 145 ms warm), which measures the CDN rather than the page. The first
// byte's median is printed beside LCP, so a slow edge still shows.
// =============================================================================
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LIVE_LCP_LIMIT_MS, liveResults } from './lighthouse-medians.mjs'

const PAGES = ['https://norav.dev/', 'https://norav.dev/ru/']
const RUNS = 5
const LHCI = '@lhci/cli@0.16.0'

const seconds = (ms) => (ms === null ? 'none' : `${(ms / 1000).toFixed(2)} s`)
const millis = (ms) => (ms === null ? 'none' : `${Math.round(ms)} ms`)

function fail(message) {
  console.error(`[live] ${message}`)
  process.exitCode = 1
}

async function warmUp() {
  for (const page of PAGES) {
    const response = await fetch(page)
    if (!response.ok) throw new Error(`${page} answered ${response.status}.`)
    await response.arrayBuffer()
  }
}

function collect(dir) {
  writeFileSync(join(dir, 'lighthouserc.json'), JSON.stringify({ ci: { collect: { url: PAGES, numberOfRuns: RUNS } } }))
  const run = spawnSync('npx', ['-y', LHCI, 'collect', '--config=lighthouserc.json'], { cwd: dir, stdio: 'inherit' })
  if (run.status !== 0) throw new Error('Lighthouse did not finish its runs.')
  const reports = join(dir, '.lighthouseci')
  return readdirSync(reports)
    .filter((file) => /^lhr-[\d-]+\.json$/.test(file))
    .map((file) => JSON.parse(readFileSync(join(reports, file), 'utf8')))
}

// A folder of its own, so lhci can't pick up the repo's lighthouserc.json and its local server.
const dir = mkdtempSync(join(tmpdir(), 'measure-live-'))
try {
  await warmUp()
  const results = liveResults(collect(dir), { pages: PAGES, runs: RUNS })
  for (const result of results) {
    console.log(
      `[live] ${result.url}  LCP ${seconds(result.lcp)}, median of ${result.runs} runs; first byte ${millis(result.ttfb)}`,
    )
    for (const problem of result.problems) fail(`${result.url} ${problem}`)
    if (result.problems.length === 0 && !result.pass) fail(`${result.url} is past ${seconds(LIVE_LCP_LIMIT_MS)}.`)
  }
  if (process.exitCode !== 1) console.log(`[live] Every page is within ${seconds(LIVE_LCP_LIMIT_MS)}.`)
} catch (error) {
  fail(error.message)
} finally {
  rmSync(dir, { recursive: true, force: true })
}

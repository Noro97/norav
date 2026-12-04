// =============================================================================
// Medians of Lighthouse runs, per page, and the line live LCP has to stay under.
// scripts/measure-live.mjs runs Lighthouse against production and prints these.
// =============================================================================

/** D11's target for the first paint that matters, on production, in milliseconds. */
export const LIVE_LCP_LIMIT_MS = 1000

/** The middle value, or the mean of the middle two. */
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/**
 * One line per page, in the order pages first appear: how many runs it had, the median
 * LCP and server response time, and whether it passed. A run that broke or measured no
 * LCP fails its page, rather than leaving a median of fewer runs that looks fine.
 */
export function liveResults(reports, limit = LIVE_LCP_LIMIT_MS) {
  const byUrl = new Map()
  for (const report of reports) byUrl.set(report.requestedUrl, [...(byUrl.get(report.requestedUrl) ?? []), report])

  return [...byUrl].map(([url, runs]) => {
    const lcps = runs.map((run) => run.audits['largest-contentful-paint']?.numericValue)
    const problems = runs.flatMap((run, index) => {
      if (run.runtimeError) return [`run ${index + 1}: ${run.runtimeError.code}`]
      if (lcps[index] === undefined) return [`run ${index + 1}: no LCP`]
      return []
    })
    const lcp = median(lcps.filter((value) => value !== undefined))
    const ttfb = median(runs.map((run) => run.audits['server-response-time']?.numericValue ?? 0))
    return { url, runs: runs.length, lcp, ttfb, pass: problems.length === 0 && lcp <= limit, problems }
  })
}

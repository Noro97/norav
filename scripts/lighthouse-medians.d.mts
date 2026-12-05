export interface LighthouseReport {
  requestedUrl: string
  runtimeError?: { code: string }
  audits: Record<string, { numericValue?: number }>
}
export interface LiveOptions {
  pages: string[]
  runs: number
  limit?: number
}
export interface LiveResult {
  url: string
  runs: number
  lcp: number | null
  ttfb: number | null
  pass: boolean
  problems: string[]
}
export const LIVE_LCP_LIMIT_MS: number
export function median(values: number[]): number
export function liveResults(reports: LighthouseReport[], options: LiveOptions): LiveResult[]

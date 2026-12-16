export interface SizePair {
  raw: number
  gzip: number
}
export interface BundleLimits {
  js: SizePair
  css: SizePair
  shell: SizePair
  page: SizePair
}
export interface EntryTotals {
  js: SizePair
  css: SizePair
  content: SizePair
}
export interface MeasuredFile extends SizePair {
  path: string
}
export const LIMITS: BundleLimits
export function entryAssets(html: string): { js: string[]; css: string[]; content: string[] }
export function headStyles(html: string): string[]
export function measure(dist: string): {
  files: { js: MeasuredFile[]; css: MeasuredFile[]; content: MeasuredFile[] }
  totals: EntryTotals
}
export type ContentChunk = { kind: 'shell'; locale: string } | { kind: 'page'; locale: string; page: string }
export function contentChunk(path: string): ContentChunk | undefined
export function measureContent(dist: string): (ContentChunk & MeasuredFile)[]
export function contentOverBudget(
  chunks: ((ContentChunk & MeasuredFile) | { kind: 'shell' | 'page'; path: string; raw: number; gzip: number })[],
  limits?: BundleLimits,
): { kind: 'shell' | 'page'; measure: 'raw' | 'gzip'; size: number; limit: number; path: string }[]
export function refreshesFromCms(dist: string, files: MeasuredFile[]): boolean
export function codeWithSnapshot(dist: string, files: MeasuredFile[], checksum: string): string[]
export function overBudget(
  totals: Pick<EntryTotals, 'js' | 'css'>,
  limits?: BundleLimits,
): { kind: 'js' | 'css'; measure: 'raw' | 'gzip'; size: number; limit: number }[]

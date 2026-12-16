export interface GraphChunk {
  file: string
  isEntry: boolean
  /** The module the chunk was split for, from the repo root; null for a shared chunk. */
  facade: string | null
  imports: string[]
  dynamicImports: string[]
  modules: string[]
}
export interface LazyOnlyRule {
  what: string
  module: RegExp
}
export interface LazyBudget {
  name: string
  facade?: RegExp
  module?: RegExp
  gzip: number
}
export interface MeasuredLazyChunk {
  file: string
  budget: string
  gzip: number
  limit: number
}
export const CHUNK_GRAPH: string
export const CONTENT_CHUNKS: string
export const LAZY_ONLY: LazyOnlyRule[]
export const LAZY_BUDGETS: LazyBudget[]
export function moduleName(id: string, root: string): string
export function describeChunks(bundle: Record<string, unknown>, root: string): GraphChunk[]
export function entryScript(html: string): string
export function lazyModulesInEntry(
  chunks: GraphChunk[],
  script: string,
  rules?: LazyOnlyRule[],
): { chunk: string; module: string; what: string }[]
export function budgetFor(chunk: GraphChunk, budgets?: LazyBudget[]): LazyBudget
export function checkLazyChunks(
  chunks: GraphChunk[],
  script: string,
  gzipOf: (file: string) => number,
  budgets?: LazyBudget[],
): MeasuredLazyChunk[]
export function chunkPrefix(facade: string | null): string

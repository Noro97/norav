#!/usr/bin/env node
// =============================================================================
// Fails when the first page loads a module that belongs in a lazy chunk, or when
// a lazy chunk grows past its limit. The rules and the reasons for them are in
// scripts/chunk-graph.mjs; this reads the build, checks it and prints.
//
// Runs in CI after `npm run build`, beside scripts/check-bundle-size.mjs, which
// measures what the first page loads.
// =============================================================================
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { CHUNK_GRAPH, checkLazyChunks, entryScript, lazyModulesInEntry } from './chunk-graph.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const graphFile = join(root, CHUNK_GRAPH)
const kb = (bytes) => `${(bytes / 1000).toFixed(1)} KB`

function fail(message) {
  console.error(`[chunks] ${message}`)
  process.exit(1)
}

if (!existsSync(graphFile)) fail(`${CHUNK_GRAPH} is missing. Run npm run build first.`)
const chunks = JSON.parse(readFileSync(graphFile, 'utf8'))

let script
let misplaced
try {
  script = entryScript(readFileSync(join(dist, 'index.html'), 'utf8'))
  misplaced = lazyModulesInEntry(chunks, script)
} catch (error) {
  fail(error.message)
}

if (misplaced.length > 0) {
  for (const { chunk, module, what } of misplaced) console.error(`[chunks] ${chunk} holds ${module}: ${what}.`)
  fail('The first page reaches these through static imports. Load them with the section that uses them.')
}
console.log(`[chunks] ${script} reaches nothing that belongs in a lazy chunk.`)

const gzipOf = (file) => gzipSync(readFileSync(join(dist, file)), { level: 9 }).length
const lazy = checkLazyChunks(chunks, script, gzipOf)
const largest = new Map()
for (const each of lazy) if ((largest.get(each.budget)?.gzip ?? 0) < each.gzip) largest.set(each.budget, each)
for (const [budget, each] of largest) {
  console.log(`[chunks] ${budget}: largest ${each.file}, ${kb(each.gzip)} of ${kb(each.limit)} gzip`)
}

const over = lazy.filter((each) => each.gzip > each.limit)
if (over.length > 0) {
  for (const each of over) console.error(`[chunks] ${each.file} is ${kb(each.gzip)} gzip, past the ${each.budget} limit of ${kb(each.limit)}.`)
  fail('Split it, or raise its limit in scripts/chunk-graph.mjs and say why in the PR.')
}
console.log(`[chunks] ${lazy.length} lazy chunks, each within its limit.`)

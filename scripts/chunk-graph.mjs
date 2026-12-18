// =============================================================================
// What each chunk of the browser build holds, and two rules about it: which
// modules the first page must never load, and how large a lazy chunk may grow.
//
// vite.config.ts writes the graph as it builds, to node_modules/.cache rather than
// dist, which is deployed. Vite's own manifest names a chunk by its first module
// only, so it can't show a library bundled into the entry; this lists every module
// of every chunk. scripts/check-chunks.mjs reads it after `npm run build`.
// =============================================================================
import { isAbsolute, relative, sep } from 'node:path'

/** Where the build leaves the graph, from the repo root. */
export const CHUNK_GRAPH = 'node_modules/.cache/chunks.json'

/**
 * Where the build lists the baked copy's chunks (vite-content-plugin.ts): per language its
 * shell, and each page's chunk by slug, for scripts/prerender.mjs to preload.
 */
export const CONTENT_CHUNKS = 'node_modules/.cache/content-chunks.json'

/** A module id as a path from the repo root, without the `\0` and `?query` plugins add. */
export function moduleName(id, root) {
  const path = id.replace(/^\0/, '').replace(/\?.*$/, '')
  return isAbsolute(path) ? relative(root, path).split(sep).join('/') : path
}

/** The chunks of a Rollup bundle, each with every module it holds. */
export function describeChunks(bundle, root) {
  return Object.values(bundle)
    .filter((output) => output.type === 'chunk')
    .map((chunk) => ({
      file: chunk.fileName,
      isEntry: chunk.isEntry,
      facade: chunk.facadeModuleId ? moduleName(chunk.facadeModuleId, root) : null,
      imports: chunk.imports,
      dynamicImports: chunk.dynamicImports,
      modules: chunk.moduleIds.map((id) => moduleName(id, root)),
    }))
}

/** The script index.html starts the page with, as a path in dist. */
export function entryScript(html) {
  for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) {
    const src = /\bsrc="\/(assets\/[^"]+\.js)"/.exec(tag)?.[1]
    if (/\btype="module"/.test(tag) && src) return src
  }
  throw new Error('index.html has no module script. Run the build first.')
}

/** The page's entry chunk, or an error when the graph comes from another build. */
function entryChunk(chunks, script) {
  const entry = chunks.find((chunk) => chunk.file === script)
  if (!entry?.isEntry) throw new Error(`The chunk graph has no entry ${script}: it is from another build. Run npm run build.`)
  return entry
}

/**
 * The chunks the page loads before anything lazy: the entry and every chunk its static
 * imports reach. A dynamic import is where lazy loading starts, so it isn't followed.
 */
function firstChunks(chunks, script) {
  const byFile = new Map(chunks.map((chunk) => [chunk.file, chunk]))
  const reached = new Map()
  const queue = [entryChunk(chunks, script).file]
  while (queue.length > 0) {
    const file = queue.shift()
    if (reached.has(file)) continue
    const chunk = byFile.get(file)
    if (!chunk) throw new Error(`${file} is imported but not in the chunk graph.`)
    reached.set(file, chunk)
    queue.push(...chunk.imports)
  }
  return [...reached.values()]
}

/**
 * What the first page must not load. Each belongs in the chunk of the section that uses it.
 */
export const LAZY_ONLY = [
  { what: 'a diagram', module: /^src\/diagrams\// },
  { what: 'WebGL', module: /^src\/gl\// },
  // The motion system schedules from the entry; whatever moves things arrives later.
  { what: 'the lazy half of the motion system', module: /^src\/motion\/lazy\// },
  // Each demo's frame and blueprint come in the demo's own chunk, which the prerendered page already shows.
  { what: "a demo's frame or blueprint", module: /^src\/components\/sections\/(blueprints|demo)\// },
  { what: 'the projects or terminal strings', module: /^src\/i18n\/locales\/[^/]+\/(projects|terminal)\.json$/ },
  { what: 'framer-motion', module: /^node_modules\/(framer-motion|motion-dom|motion-utils)\// },
  { what: 'Leaflet', module: /^node_modules\/leaflet\// },
  { what: 'three.js', module: /^node_modules\/three\// },
  { what: 'canvas-confetti', module: /^node_modules\/canvas-confetti\// },
  // Only an address nobody published draws it, and main.tsx fetches it before drawing 404.html.
  { what: 'the not-found page and its map', module: /^src\/(components\/NotFound\.tsx|content\/site-map\.ts)$/ },
  // Only a page framed beside the CMS's editor, opened with a preview key, loads it.
  { what: 'the preview beside the CMS', module: /^(src\/content\/embed\/|packages\/content-schema\/src\/preview-protocol\.ts$)/ },
  // Fetched the first time someone opens a Composer gallery's picture.
  { what: "the Composer gallery's lightbox", module: /^src\/components\/sections\/composer\/Lightbox\.tsx$/ },
]

/** Every module the page's first chunks hold that belongs in a lazy one. */
export function lazyModulesInEntry(chunks, script, rules = LAZY_ONLY) {
  return firstChunks(chunks, script).flatMap((chunk) =>
    chunk.modules.flatMap((module) =>
      rules.filter((rule) => rule.module.test(module)).map((rule) => ({ chunk: chunk.file, module, what: rule.what })),
    ),
  )
}

/**
 * Gzip limits for lazy chunks, in bytes: a chunk falls under the first rule it matches.
 * A chunk is known by the module it was split for (its facade) or by a library it
 * holds, never by its file name: Rollup names a chunk after its first module, so
 * src/lib/motion.ts would make a `motion-*.js` too.
 */
export const LAZY_BUDGETS = [
  { name: 'motion', facade: /^src\/motion\//, gzip: 3_000 },
  { name: 'diagrams', facade: /^src\/diagrams\//, gzip: 12_000 },
  { name: 'gl', facade: /^src\/gl\//, gzip: 8_000 },
  // Preloaded beside the entry on every Russian page, so it holds the common strings only.
  { name: 'Russian strings', facade: /^src\/i18n\/russian\.ts$/, gzip: 1_500 },
  // Older than these budgets and past 40 KB, each fetched by one demo alone: held where
  // they were on 2026-12-05, with about 1 KB to spare.
  { name: 'OmniGrid', facade: /^src\/components\/sections\/OmniGrid\/OmniGridWidget\.tsx$/, gzip: 57_000 },
  // About's badge alone, fetched after that page has drawn (owner, 2026-12-19).
  { name: 'three.js', module: /^node_modules\/three\//, gzip: 160_000 },
  { name: 'Leaflet', module: /^node_modules\/leaflet\//, gzip: 46_000 },
  { name: 'framer-motion', module: /^node_modules\/framer-motion\//, gzip: 45_000 },
  { name: 'any other', gzip: 40_000 },
]

/** The rule a lazy chunk falls under. */
export function budgetFor(chunk, budgets = LAZY_BUDGETS) {
  return budgets.find(
    (rule) =>
      (!rule.facade || rule.facade.test(chunk.facade ?? '')) &&
      (!rule.module || chunk.modules.some((module) => rule.module.test(module))),
  )
}

/** The baked copy's chunks (vite-content-plugin.ts), which scripts/check-bundle-size.mjs measures as content. */
const CONTENT = /^virtual:baked-content\//

/** Every chunk fetched after the first page, measured by `gzipOf(file)`, with its limit. */
export function checkLazyChunks(chunks, script, gzipOf, budgets = LAZY_BUDGETS) {
  const first = new Set(firstChunks(chunks, script).map((chunk) => chunk.file))
  return chunks
    .filter((chunk) => !first.has(chunk.file) && !CONTENT.test(chunk.facade ?? ''))
    .map((chunk) => {
      const budget = budgetFor(chunk, budgets)
      return { file: chunk.file, budget: budget.name, gzip: gzipOf(chunk.file), limit: budget.gzip }
    })
}

/** The budgets whose chunks carry the budget's name, so dist/assets shows them. */
const NAMED_BUDGETS = new Set(['motion', 'diagrams', 'gl'])

/** The start of a chunk's file name: its budget's name, for the chunks above. */
export function chunkPrefix(facade) {
  const rule = LAZY_BUDGETS.find((each) => NAMED_BUDGETS.has(each.name) && each.facade.test(facade ?? ''))
  return rule ? `${rule.name}-` : ''
}

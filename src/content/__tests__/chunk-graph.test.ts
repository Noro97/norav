import { describe, expect, it } from 'vitest'
import {
  budgetFor,
  checkLazyChunks,
  chunkPrefix,
  describeChunks,
  entryScript,
  lazyModulesInEntry,
  moduleName,
  type GraphChunk,
} from '../../../scripts/chunk-graph.mjs'

const ROOT = '/repo'

const chunk = (file: string, rest: Partial<GraphChunk> = {}): GraphChunk => ({
  file,
  isEntry: false,
  facade: null,
  imports: [],
  dynamicImports: [],
  modules: [],
  ...rest,
})

/** An entry that imports a shared chunk statically and a demo lazily. */
const GRAPH: GraphChunk[] = [
  chunk('assets/index-a.js', {
    isEntry: true,
    facade: 'index.html',
    imports: ['assets/shared-b.js'],
    dynamicImports: ['assets/Demo-c.js'],
    modules: ['src/main.tsx', 'src/App.tsx'],
  }),
  chunk('assets/shared-b.js', { modules: ['src/lib/format.ts'] }),
  chunk('assets/Demo-c.js', {
    facade: 'src/components/sections/Demo.tsx',
    modules: ['src/components/sections/Demo.tsx', 'node_modules/canvas-confetti/dist/confetti.module.mjs'],
  }),
]

describe('moduleName', () => {
  it('names a module from the repo root', () => {
    expect(moduleName('/repo/src/main.tsx', ROOT)).toBe('src/main.tsx')
  })

  it('drops the marker and the query a plugin adds', () => {
    expect(moduleName('\0/repo/node_modules/leaflet/dist/leaflet-src.js?commonjs-module', ROOT)).toBe(
      'node_modules/leaflet/dist/leaflet-src.js',
    )
    expect(moduleName('\0vite/preload-helper.js', ROOT)).toBe('vite/preload-helper.js')
  })
})

describe('describeChunks', () => {
  it('keeps the chunks of a bundle, with every module they hold', () => {
    const bundle = {
      'assets/index-a.js': {
        type: 'chunk',
        fileName: 'assets/index-a.js',
        isEntry: true,
        facadeModuleId: '/repo/index.html',
        imports: [],
        dynamicImports: ['assets/Demo-c.js'],
        moduleIds: ['\0vite/preload-helper.js', '/repo/src/main.tsx'],
      },
      'assets/index-d.css': { type: 'asset', fileName: 'assets/index-d.css' },
    }
    expect(describeChunks(bundle, ROOT)).toEqual([
      chunk('assets/index-a.js', {
        isEntry: true,
        facade: 'index.html',
        dynamicImports: ['assets/Demo-c.js'],
        modules: ['vite/preload-helper.js', 'src/main.tsx'],
      }),
    ])
  })
})

describe('entryScript', () => {
  it('finds the module script index.html starts with', () => {
    const html = `<script type="application/ld+json">{}</script>
      <script type="module" crossorigin src="/assets/index-a.js"></script>
      <link rel="modulepreload" crossorigin href="/assets/shared-b.js">`
    expect(entryScript(html)).toBe('assets/index-a.js')
  })

  it('fails on a page with no entry script', () => {
    expect(() => entryScript('<html></html>')).toThrow(/no module script/)
  })
})

describe('lazyModulesInEntry', () => {
  it('passes an entry that reaches its lazy modules only through dynamic imports', () => {
    expect(lazyModulesInEntry(GRAPH, 'assets/index-a.js')).toEqual([])
  })

  it('names a lazy module the entry reaches through a static import', () => {
    const graph = GRAPH.map((each) =>
      each.file === 'assets/shared-b.js'
        ? { ...each, modules: [...each.modules, 'node_modules/leaflet/dist/leaflet-src.js'] }
        : each,
    )
    expect(lazyModulesInEntry(graph, 'assets/index-a.js')).toEqual([
      { chunk: 'assets/shared-b.js', module: 'node_modules/leaflet/dist/leaflet-src.js', what: 'Leaflet' },
    ])
  })

  it.each([
    ['src/diagrams/Flow.tsx', 'a diagram'],
    ['src/gl/Field.ts', 'WebGL'],
    ['src/motion/lazy/scrub.ts', 'the lazy half of the motion system'],
    ['src/components/sections/blueprints/proof.tsx', "a demo's frame or blueprint"],
    ['src/components/sections/demo/DemoFrame.tsx', "a demo's frame or blueprint"],
    ['src/i18n/locales/en/projects.json', 'the projects or terminal strings'],
    ['src/i18n/locales/ru/terminal.json', 'the projects or terminal strings'],
    ['node_modules/framer-motion/dist/es/index.mjs', 'framer-motion'],
    ['node_modules/motion-dom/dist/es/index.mjs', 'framer-motion'],
    ['node_modules/canvas-confetti/dist/confetti.module.mjs', 'canvas-confetti'],
  ])('keeps %s out of the entry', (module, what) => {
    const graph = [chunk('assets/index-a.js', { isEntry: true, modules: ['src/main.tsx', module] })]
    expect(lazyModulesInEntry(graph, 'assets/index-a.js')).toEqual([{ chunk: 'assets/index-a.js', module, what }])
  })

  it('lets the scheduling half of the motion system and the common strings stay in it', () => {
    const graph = [
      chunk('assets/index-a.js', {
        isEntry: true,
        modules: ['src/motion/enhance.ts', 'src/i18n/locales/en/common.json'],
      }),
    ]
    expect(lazyModulesInEntry(graph, 'assets/index-a.js')).toEqual([])
  })

  it('refuses a graph from another build than the page', () => {
    expect(() => lazyModulesInEntry(GRAPH, 'assets/index-z.js')).toThrow(/another build/)
  })
})

describe('budgetFor', () => {
  it.each([
    ['src/motion/scrub.ts', 'motion', 3_000],
    ['src/diagrams/Flow.tsx', 'diagrams', 12_000],
    ['src/gl/Field.ts', 'gl', 8_000],
    ['src/i18n/russian.ts', 'Russian strings', 1_500],
    ['src/components/sections/CaseStudy.tsx', 'any other', 40_000],
  ])('knows a chunk split for %s', (facade, name, gzip) => {
    expect(budgetFor(chunk('assets/x-1.js', { facade, modules: [facade] }))).toMatchObject({ name, gzip })
  })

  it('knows a chunk by what it holds, not by its file name', () => {
    expect(budgetFor(chunk('assets/motion-1.js', { facade: 'src/lib/motion.ts' }))).toMatchObject({ name: 'any other' })
    expect(
      budgetFor(chunk('assets/use-motion-value-1.js', { modules: ['node_modules/framer-motion/dist/es/value/index.mjs'] })),
    ).toMatchObject({ name: 'framer-motion' })
  })
})

describe('checkLazyChunks', () => {
  const sizes: Record<string, number> = { 'assets/index-a.js': 200_000, 'assets/shared-b.js': 90_000, 'assets/Demo-c.js': 41_000 }
  const gzipOf = (file: string) => sizes[file] ?? 0

  it('measures every chunk after the first page against its limit', () => {
    expect(checkLazyChunks(GRAPH, 'assets/index-a.js', gzipOf)).toEqual([
      { file: 'assets/Demo-c.js', budget: 'any other', gzip: 41_000, limit: 40_000 },
    ])
  })

  it("leaves the baked copy's shells and pages to the content budget", () => {
    const graph = [
      ...GRAPH,
      chunk('assets/content.en-e.js', { facade: 'virtual:baked-content/en' }),
      chunk('assets/content.ru.work.yerkir-f.js', { facade: 'virtual:baked-content/ru/work/yerkir' }),
    ]
    sizes['assets/content.en-e.js'] = 90_000
    sizes['assets/content.ru.work.yerkir-f.js'] = 50_000
    const files = checkLazyChunks(graph, 'assets/index-a.js', gzipOf).map((each) => each.file)
    expect(files).not.toContain('assets/content.en-e.js')
    expect(files).not.toContain('assets/content.ru.work.yerkir-f.js')
  })
})

describe('chunkPrefix', () => {
  it.each([
    ['src/motion/lazy/scrub.ts', 'motion-'],
    ['src/diagrams/Flow.tsx', 'diagrams-'],
    ['src/gl/Field.ts', 'gl-'],
    ['src/components/sections/CaseStudy.tsx', ''],
    [null, ''],
  ])('names a chunk split for %s after its budget', (facade, prefix) => {
    expect(chunkPrefix(facade)).toBe(prefix)
  })
})

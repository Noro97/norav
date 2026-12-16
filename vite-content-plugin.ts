import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { CONTENT_CHUNKS } from './scripts/chunk-graph.mjs'
import { contentChunkName, splitSnapshot } from './packages/content-schema/src/content-split'
import type { Snapshot } from './packages/content-schema/src/snapshot'

/**
 * The baked copy as chunks: per language a shell every page loads, and one chunk per page.
 *
 * `src/content/snapshot.<locale>.json` stays the whole publication, as the CMS serves it and
 * as the prerender, the tests and the sitemap read it. This splits it as Vite builds
 * (packages/content-schema/src/content-split.ts), into modules nothing writes to disk:
 *
 * - `virtual:baked-content/<locale>`: the shell, and `pages`, each page's chunk by its slug.
 * - `virtual:baked-content/<locale>/<slug>`: one page, whole.
 *
 * src/content/baked.ts imports the shell. The prerender preloads a page's shell and its own
 * chunk beside the entry, from the list this writes at the end of the browser build.
 */

const PREFIX = 'virtual:baked-content/'

/** What CONTENT_CHUNKS holds: the paths of a language's shell, and of each page's chunk by slug. */
export type ContentChunks = Record<string, { shell: string; pages: Record<string, string> }>

interface ContentModule {
  locale: string
  /** Absent for the shell. */
  slug?: string
}

/** The language and page of a module id, resolved or not. */
export function contentModule(id: string | null | undefined): ContentModule | undefined {
  const name = id?.replace(/^\0/, '')
  if (!name?.startsWith(PREFIX)) return undefined
  const [locale = '', ...slug] = name.slice(PREFIX.length).split('/')
  return slug.length > 0 ? { locale, slug: slug.join('/') } : { locale }
}

/** What a module's chunk is called in dist/assets, before its hash. Undefined for any other chunk. */
export function chunkNameOf(id: string | null | undefined): string | undefined {
  const module = contentModule(id)
  return module && contentChunkName(module.locale, module.slug)
}

/** A JSON document as a module. JSON.parse of a string reads faster than the same object as code. */
const jsonModule = (value: unknown) => `export default JSON.parse(${JSON.stringify(JSON.stringify(value))})`

/** The module code of a shell: its snapshot, and a loader for each page it summarises. */
export function shellModule(snapshot: Snapshot): string {
  const { shell, pages } = splitSnapshot(snapshot)
  const loaders = pages.map((page) => {
    const id = JSON.stringify(`${PREFIX}${snapshot.locale}/${page.slug}`)
    return `${JSON.stringify(page.slug)}: () => import(${id})`
  })
  return `${jsonModule(shell)}\nexport const pages = {\n${loaders.join(',\n')}\n}\n`
}

/** The module code of one page, or undefined when the snapshot has no chunk for it. */
export function pageModule(snapshot: Snapshot, slug: string): string | undefined {
  const page = splitSnapshot(snapshot).pages.find((candidate) => candidate.slug === slug)
  return page && jsonModule(page)
}

export function bakedContentPlugin(root: string): Plugin[] {
  const snapshotFile = (locale: string) => path.join(root, 'src', 'content', `snapshot.${locale}.json`)
  return [
    {
      name: 'norav:baked-content',
      resolveId(id) {
        return contentModule(id) ? `\0${id}` : undefined
      },
      load(id) {
        if (!id.startsWith('\0')) return undefined
        const module = contentModule(id)
        if (!module || !/^[a-z]{2}$/.test(module.locale)) return undefined
        const file = snapshotFile(module.locale)
        this.addWatchFile(file)
        const snapshot = JSON.parse(readFileSync(file, 'utf8')) as Snapshot
        const code = module.slug === undefined ? shellModule(snapshot) : pageModule(snapshot, module.slug)
        if (code === undefined) this.error(`${file} has no page "${module.slug}" to bake as a chunk.`)
        return code
      },
    },
    {
      name: 'norav:baked-content-build',
      apply: (_config, env) => env.command === 'build' && !env.isSsrBuild,
      // English's shell beside the entry script. Without it the browser would only ask for
      // it once the entry had run, a round trip later, and hydration would wait for it. A
      // page in another language, and each page's own chunk, are scripts/prerender.mjs's.
      transformIndexHtml: {
        order: 'post',
        handler(_html, { bundle }) {
          const chunk = Object.values(bundle ?? {}).find(
            (output) => output.type === 'chunk' && chunkNameOf(output.facadeModuleId) === contentChunkName('en'),
          )
          if (!chunk) throw new Error('[baked-content] the build has no chunk for the English shell')
          return [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${chunk.fileName}` }, injectTo: 'head' }]
        },
      },
      writeBundle(_options, bundle) {
        const chunks: ContentChunks = {}
        for (const output of Object.values(bundle)) {
          const module = output.type === 'chunk' ? contentModule(output.facadeModuleId) : undefined
          if (!module) continue
          const entry = (chunks[module.locale] ??= { shell: '', pages: {} })
          if (module.slug === undefined) entry.shell = `/${output.fileName}`
          else entry.pages[module.slug] = `/${output.fileName}`
        }
        const file = path.join(root, CONTENT_CHUNKS)
        mkdirSync(path.dirname(file), { recursive: true })
        writeFileSync(file, `${JSON.stringify(chunks, null, 2)}\n`)
      },
    },
  ]
}

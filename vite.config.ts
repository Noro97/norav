import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { CHUNK_GRAPH, chunkPrefix, describeChunks, moduleName } from './scripts/chunk-graph.mjs'
import { CONTENT_VERSION_FILE, contentVersion } from './scripts/content-version.mjs'
import { inlineStylesheet } from './scripts/inline-stylesheet.mjs'
import { apiDevPlugin } from './vite-api-plugin'
import { profilePlugin } from './vite-profile-plugin'
import { LAB_DEPLOYMENT, LAB_SERVED, previewLikeVercelPlugin } from './vite-preview-plugin'

/**
 * Preloads the baked snapshot beside the entry script. The snapshot is a chunk of its
 * own (src/content/baked.ts), and without this the browser would only ask for it once
 * the entry had run, a round trip later, and hydration would wait for it.
 */
function preloadSnapshotPlugin(): Plugin {
  return {
    name: 'norav:preload-snapshot',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        const chunk = Object.values(bundle ?? {}).find(
          (output) => output.type === 'chunk' && output.facadeModuleId?.endsWith('/src/content/snapshot.en.json'),
        )
        if (!chunk) throw new Error('[preload-snapshot] the build has no chunk for src/content/snapshot.en.json')
        return [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${chunk.fileName}` }, injectTo: 'head' }]
      },
    },
  }
}

/**
 * Writes the site's stylesheet into the head as a `<style>`, ahead of the entry script,
 * so the first paint asks for nothing but the page. scripts/inline-stylesheet.mjs says
 * why, and why the file stays in the build behind a disabled link.
 */
function inlineStylesheetPlugin(): Plugin {
  return {
    name: 'norav:inline-stylesheet',
    apply: (_config, env) => env.command === 'build' && !env.isSsrBuild,
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle, chunk }) {
        const sheets = [...(chunk?.viteMetadata?.importedCss ?? [])]
        const asset = sheets.length === 1 ? bundle?.[sheets[0]] : undefined
        if (asset?.type !== 'asset') {
          throw new Error(`[inline-stylesheet] the entry should import one stylesheet, and imports ${sheets.length}`)
        }
        const css = typeof asset.source === 'string' ? asset.source : new TextDecoder().decode(asset.source)
        return inlineStylesheet(html, `/${asset.fileName}`, css)
      },
    },
  }
}

/**
 * Puts /content-version.json beside the pages: the version and checksum of the snapshot
 * this build bakes, which the CMS reads from the live site to tell whether a publish has
 * reached its first paint yet (scripts/content-version.mjs). Served in development too,
 * from the committed snapshot.
 */
function contentVersionPlugin(): Plugin {
  const body = () =>
    `${JSON.stringify(contentVersion(JSON.parse(readFileSync(path.join(__dirname, 'src/content/snapshot.en.json'), 'utf8'))))}\n`
  return {
    name: 'norav:content-version',
    apply: (_config, env) => !env.isSsrBuild,
    configureServer(server) {
      server.middlewares.use(`/${CONTENT_VERSION_FILE}`, (_request, response) => {
        response.setHeader('Content-Type', 'application/json')
        response.setHeader('Cache-Control', 'no-store')
        response.end(body())
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: CONTENT_VERSION_FILE, source: body() })
    },
  }
}

/**
 * Writes every module of every chunk to node_modules/.cache/chunks.json, for
 * scripts/check-chunks.mjs. The browser build only: the server build's chunks never
 * reach a reader.
 */
function chunkGraphPlugin(): Plugin {
  return {
    name: 'norav:chunk-graph',
    apply: (_config, env) => env.command === 'build' && !env.isSsrBuild,
    writeBundle(_options, bundle) {
      const file = path.join(__dirname, CHUNK_GRAPH)
      mkdirSync(path.dirname(file), { recursive: true })
      writeFileSync(file, JSON.stringify(describeChunks(bundle, __dirname), null, 2))
    },
  }
}

/**
 * Who may frame the site on this machine: itself, and the CMS's `dev:local` beside its
 * editor. vercel.json says the same for production with https://cms.norav.dev, and
 * never names localhost.
 */
const LOCAL_FRAMING = { 'Content-Security-Policy': "frame-ancestors 'self' http://localhost:3300" }

/**
 * The Lab's frame and files, sent where vercel.json's rewrites send them, so a Lab exhibit's
 * page runs its exhibit on this machine too. `LAB_ORIGIN` points them at a local build of the
 * Lab instead, such as its `vite preview` on http://localhost:4180.
 */
function labProxy(origin: string) {
  return {
    [LAB_SERVED.source]: {
      target: origin,
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/lab\/embed(?=\?|$)/, '/lab/'),
    },
  }
}

export default defineConfig(({ mode, isPreview, isSsrBuild }) => {
  // Load .env so ANTHROPIC_API_KEY is available in process.env for the dev plugin
  const env = loadEnv(mode, process.cwd(), '')
  Object.assign(process.env, env)

  return {
  // No SPA fallback in `vite preview`. See vite-preview-plugin.ts.
  appType: isPreview ? 'mpa' : 'spa',
  plugins: [
    react(),
    apiDevPlugin(),
    profilePlugin(),
    previewLikeVercelPlugin(),
    preloadSnapshotPlugin(),
    inlineStylesheetPlugin(),
    chunkGraphPlugin(),
    contentVersionPlugin(),
  ],
  server: { headers: LOCAL_FRAMING, proxy: labProxy(process.env.LAB_ORIGIN || LAB_DEPLOYMENT) },
  preview: { headers: LOCAL_FRAMING, proxy: labProxy(process.env.LAB_ORIGIN || LAB_DEPLOYMENT) },
  resolve: {
    alias: [
      { find: '@', replacement: path.resolve(__dirname, './src') },
      // Workspace package consumed as source: Vite transpiles it like app code,
      // so the shared schema needs no build step of its own.
      { find: '@norav/content-schema', replacement: path.resolve(__dirname, './packages/content-schema/src') },
      { find: '@norav/design-tokens', replacement: path.resolve(__dirname, './packages/design-tokens/src') },
      // Exactly the shim, not its `with-selector` sibling.
      { find: /^use-sync-external-store\/shim$/, replacement: path.resolve(__dirname, './src/lib/use-sync-external-store-shim.ts') },
    ],
  },
  build: {
    chunkSizeWarningLimit: 600,
    // A motion, diagram or WebGL chunk carries its budget's name (scripts/chunk-graph.mjs);
    // every other name is Vite's own. The server build keeps its defaults.
    rollupOptions: isSsrBuild
      ? undefined
      : {
          output: {
            chunkFileNames: (chunk) =>
              `assets/${chunkPrefix(chunk.facadeModuleId ? moduleName(chunk.facadeModuleId, __dirname) : null)}[name]-[hash].js`,
          },
        },
  },
}
})

import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/** The Lab's deployment, which vercel.json's rewrites send the Lab's frame and files to. */
export const LAB_DEPLOYMENT = 'https://creative-lab-rho.vercel.app'

/**
 * The Lab's frame and files: the paths vercel.json rewrites to the Lab (docs/plan/lab.md, "The
 * embed contract"). Matched on the address with its query, as Vite's proxy matches it.
 */
export const LAB_SERVED = /^\/lab\/(?:embed|assets|posters)(?=[/?]|$)/

/**
 * Makes `vite preview` answer the way Vercel does, so a local check sees what production
 * serves: a real file, then a folder's index.html with no redirect, then 404.html with a
 * 404. Vite's own fallback would answer every address with the home page.
 */
export function previewLikeVercelPlugin(): Plugin {
  return {
    name: 'preview-like-vercel',
    configurePreviewServer(server) {
      const dist = join(server.config.root, server.config.build.outDir)
      server.middlewares.use((request, response, next) => {
        // The Lab's paths are rewritten on Vercel: the proxy in vite.config.ts answers them.
        if (LAB_SERVED.test(request.url ?? '')) return next()
        const [path = '/', query] = (request.url ?? '/').split('?')
        const file = join(dist, decodeURIComponent(path))
        if (existsSync(file) && statSync(file).isFile()) return next()

        if (existsSync(join(file, 'index.html'))) {
          request.url = `${join(path, 'index.html')}${query ? `?${query}` : ''}`
          return next()
        }
        response.statusCode = 404
        response.setHeader('Content-Type', 'text/html')
        response.end(readFileSync(join(dist, '404.html')))
      })
    },
  }
}

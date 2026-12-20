import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { transformWithEsbuild, type Plugin } from 'vite'

const SOURCE = 'src/lib/keep-place.ts'

/**
 * Writes src/lib/keep-place.ts into the end of the body as a plain script, small enough to
 * carry on every page. A file of its own, or a part of the entry, would run after the first
 * paint, and the reader would see the page jump.
 */
export function keepPlacePlugin(root: string): Plugin {
  return {
    name: 'norav:keep-place',
    async transformIndexHtml() {
      const file = join(root, SOURCE)
      const { code } = await transformWithEsbuild(readFileSync(file, 'utf8'), file, {
        format: 'iife',
        minify: true,
        sourcemap: false,
        target: 'es2022',
      })
      return [{ tag: 'script', children: code.trim(), injectTo: 'body' }]
    },
  }
}

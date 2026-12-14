import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

/**
 * The CMS is its own package with its own lockfile, so it needs its own test
 * config — without one, vitest walks up and finds the site's, which expects a
 * setup file that does not exist here.
 *
 * Node by default. A component test opts into a browser with a
 * `// @vitest-environment jsdom` line at its top, so the route and library
 * tests keep starting fast.
 */
export default defineConfig({
  resolve: {
    // The same `@/` the app uses, so a route can be tested as it is written.
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    // `@norav/content-schema` is linked from ../packages and leaves zod to its
    // host. A component test resolves the package's imports from the package's
    // own folder, where CI installs nothing, so zod comes from here.
    dedupe: ['zod'],
  },
  // tsconfig says `preserve` for Next; the tests need the JSX compiled.
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    // Every route test applies all the migrations to its own PGlite first.
    // Alone that takes a second or two; with every file doing it at once on a
    // CI runner it outgrows the default 10 s. A test that starts a database
    // of its own meets the same wait.
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
})

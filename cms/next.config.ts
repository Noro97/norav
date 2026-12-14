import path from 'node:path'
import type { NextConfig } from 'next'
// Relative, not `@/`: the config is loaded before the app's path aliases exist.
import { canonicalSiteOrigin } from './src/lib/site-origin'

const nextConfig: NextConfig = {
  // The shared schema is consumed as TypeScript source, like app code.
  transpilePackages: ['@norav/content-schema'],
  // Native/WASM database drivers must not be bundled.
  serverExternalPackages: ['pg', '@electric-sql/pglite'],
  // The repo root, so file tracing keeps ../db/migrations and ../packages.
  outputFileTracingRoot: path.join(process.cwd(), '..'),
  poweredByHeader: false,
  // The admin shows `/og/work.png` and other public-folder paths from the site,
  // and its browser code can't read SITE_ORIGIN. A name of its own, because Next
  // inlines every key here into the server bundle too: reusing SITE_ORIGIN would
  // freeze the CORS allowlist to one entry. Read at build time, so a change to
  // SITE_ORIGIN reaches the previews only after a redeploy.
  env: { SITE_CANONICAL_ORIGIN: canonicalSiteOrigin(process.env.SITE_ORIGIN) },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          // The admin uses none of these; a script that got in can't either.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
        ],
      },
    ]
  },
  // Same reason as the tsconfig `zod` path: webpack resolves from the linked
  // package's real location, which sits outside this app's node_modules.
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      zod: path.join(process.cwd(), 'node_modules', 'zod'),
    }
    return config
  },
}

export default nextConfig

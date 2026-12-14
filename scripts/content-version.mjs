// =============================================================================
// The version and checksum of the snapshot a build bakes, served as
// /content-version.json.
//
// The site doesn't need it: it notices a newer publish at runtime, from the
// CMS's manifest. The CMS does. It reads this file from the live site to say
// whether the deploy after a publish has finished, is still building, or never
// started (cms/src/lib/live-status.ts). vite.config.ts writes it into the build
// and serves it in development.
// =============================================================================

export const CONTENT_VERSION_FILE = 'content-version.json'

/** What the CMS compares: the version the site bakes, and its checksum, which is the real identity. */
export function contentVersion(snapshot) {
  return {
    version: typeof snapshot?.version === 'number' ? snapshot.version : null,
    checksum: typeof snapshot?.checksum === 'string' ? snapshot.checksum : null,
    publishedAt: typeof snapshot?.publishedAt === 'string' ? snapshot.publishedAt : null,
  }
}

import { z } from 'zod'
import { queryOne } from './db'
import type { Rebuild } from './publish-run'
import { canonicalSiteOrigin } from './site-origin'

/**
 * Whether the live site has caught up with the latest publish.
 *
 * The site learns of a new version at runtime, from the manifest, so visitors
 * see it after the page loads either way. What lags is the first paint: the
 * snapshot baked into the site's build. Each build writes the version and
 * checksum it baked to `/content-version.json` (scripts/content-version.mjs).
 * Reading that file back is how the CMS tells a finished deploy from one still
 * building, or one that never started. It needs no Vercel token: the owner
 * keeps the accounts.
 */

/** How long a deploy may take before a site still behind is worth a look. */
export const BUILD_MINUTES = 10

export type LiveStatus =
  | { state: 'unpublished'; site: string }
  /** The site's file could not be read: offline, an old build without it, or not JSON. */
  | { state: 'unknown'; site: string; version: number; reason: string }
  | { state: 'live'; site: string; version: number }
  /** The deploy hook fired less than `BUILD_MINUTES` ago. */
  | { state: 'building'; site: string; version: number; siteVersion: number | null; minutes: number }
  /** Past `BUILD_MINUTES`, or the hook failed: the deploy needs a look. */
  | {
      state: 'behind'
      site: string
      version: number
      siteVersion: number | null
      minutes: number
      hook: 'triggered' | 'failed' | null
    }
  /** Nothing asks the site to rebuild, so it catches up at its next deploy. */
  | { state: 'no_hook'; site: string; version: number; siteVersion: number | null; minutes: number }

export interface LatestPublication {
  version: number
  checksum: string
  publishedAt: string
  deployHook: Rebuild | null
}

export interface SiteVersion {
  version: number | null
  checksum: string | null
}

export const CONTENT_VERSION_PATH = '/content-version.json'
const READ_TIMEOUT_MS = 4000

const siteVersionSchema = z.object({
  version: z.number().int().nullable(),
  checksum: z.string().nullable(),
})

/** Reads the version the live site bakes. Never throws: a failure is the reason it gives. */
export async function readSiteVersion(
  origin: string,
): Promise<{ ok: true; value: SiteVersion } | { ok: false; reason: string }> {
  try {
    const response = await fetch(`${origin}${CONTENT_VERSION_PATH}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    })
    if (!response.ok) return { ok: false, reason: `${CONTENT_VERSION_PATH} answered ${response.status}.` }
    const parsed = siteVersionSchema.safeParse(await response.json().catch(() => null))
    if (!parsed.success) return { ok: false, reason: `${CONTENT_VERSION_PATH} is not in the expected shape.` }
    return { ok: true, value: parsed.data }
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    return { ok: false, reason: timedOut ? 'The site did not answer in time.' : 'The site could not be reached.' }
  }
}

/** The state from what is known, with no I/O, so every branch is tested directly. */
export function liveState(input: {
  latest: LatestPublication | null
  site: { ok: true; value: SiteVersion } | { ok: false; reason: string }
  siteUrl: string
  now: Date
  hookConfigured: boolean
}): LiveStatus {
  const { latest, site, siteUrl } = input
  if (!latest) return { state: 'unpublished', site: siteUrl }
  if (!site.ok) return { state: 'unknown', site: siteUrl, version: latest.version, reason: site.reason }

  // The checksum, not the version, names the content: a restore cuts a new
  // version of old content, and a local database counts from 1 again.
  if (site.value.checksum === latest.checksum) return { state: 'live', site: siteUrl, version: latest.version }

  const minutes = Math.max(0, Math.floor((input.now.getTime() - new Date(latest.publishedAt).getTime()) / 60_000))
  const behind = { site: siteUrl, version: latest.version, siteVersion: site.value.version, minutes }
  const hook = latest.deployHook ?? (input.hookConfigured ? null : 'not_configured')

  if (hook === 'not_configured') return { state: 'no_hook', ...behind }
  if (hook === 'failed') return { state: 'behind', ...behind, hook }
  if (minutes < BUILD_MINUTES) return { state: 'building', ...behind }
  return { state: 'behind', ...behind, hook }
}

/** The live site's state against the latest publication, for the admin's header. */
export async function liveStatus(now = new Date()): Promise<LiveStatus> {
  const siteUrl = canonicalSiteOrigin(process.env.SITE_ORIGIN)
  const row = await queryOne<{ version: string; checksum: string; published_at: string; deploy_hook: Rebuild | null }>(
    `select version::text, checksum, published_at, deploy_hook from publications
      order by publications.version desc limit 1`,
  )
  const latest = row
    ? {
        version: Number(row.version),
        checksum: row.checksum,
        publishedAt: new Date(row.published_at).toISOString(),
        deployHook: row.deploy_hook,
      }
    : null
  const site = latest ? await readSiteVersion(siteUrl) : { ok: false as const, reason: 'Nothing is published yet.' }
  return liveState({ latest, site, siteUrl, now, hookConfigured: Boolean(process.env.SITE_DEPLOY_HOOK_URL) })
}

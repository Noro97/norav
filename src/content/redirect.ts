import type { SnapshotRedirect } from '@norav/content-schema'
import { tidyPath } from '@norav/content-schema/redirects'

/** A place a reader may be sent: a path on this site, or an https address. Never `//host`, which is another host. */
const SAFE_TARGET = /^(?:\/(?![\s/\\])|https:\/\/)/

/**
 * Where the CMS sends an address, or undefined when it doesn't. Read only by the not-found
 * page, which is the one place an address that is no page's can land. A trailing slash
 * doesn't make it another address, as at the server. The CMS writes only safe targets; one
 * that isn't is ignored rather than followed.
 */
export function redirectFor(redirects: readonly SnapshotRedirect[] | undefined, pathname: string): string | undefined {
  const here = tidyPath(pathname)
  const to = redirects?.find((redirect) => tidyPath(redirect.from) === here)?.to
  return to && SAFE_TARGET.test(to) ? to : undefined
}

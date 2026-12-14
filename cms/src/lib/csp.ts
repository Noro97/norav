import { canonicalSiteOrigin, LOCAL_SITE_ORIGIN, siteOrigins } from './site-origin'

/**
 * The admin's content security policy, sent with every page by the
 * middleware. Scripts run only with the page's nonce, and what those scripts
 * load in turn ('strict-dynamic'): Next's chunks, TinyMCE and its plugins from
 * /tinymce. An injected <script> or inline handler runs nowhere.
 *
 * Styles stay 'unsafe-inline', since TinyMCE and React both set style
 * attributes, and a style can't run code. Frames are the site itself, for the
 * live preview beside the editor. No framework imports: the middleware runs on
 * the edge.
 */
export interface PolicyOptions {
  nonce: string
  /** `next dev` evaluates modules with eval and talks to its server over a websocket. */
  development: boolean
  /** SITE_ORIGIN, as the environment has it. */
  siteOrigin: string | undefined
}

export const VERCEL_BLOB_API = 'https://vercel.com'
export const VERCEL_BLOB_STORES = 'https://*.public.blob.vercel-storage.com'

export function contentSecurityPolicy({ nonce, development, siteOrigin }: PolicyOptions): string {
  const sites = [...new Set([canonicalSiteOrigin(siteOrigin), ...siteOrigins(siteOrigin), ...(development ? [LOCAL_SITE_ORIGIN] : [])])]
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(development ? ["'unsafe-eval'"] : [])],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'media-src': ["'self'", 'blob:', 'https:'],
    'font-src': ["'self'", 'data:'],
    // Uploads go straight to Vercel Blob; downloads read the store.
    'connect-src': ["'self'", VERCEL_BLOB_API, VERCEL_BLOB_STORES, ...(development ? ['ws:'] : [])],
    'frame-src': ["'self'", ...sites],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'self'"],
  }
  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(' ')}`)
  if (!development) policy.push('upgrade-insecure-requests')
  return policy.join('; ')
}

/** 16 random bytes in base64, from Web Crypto so the edge runtime has it. */
export function makeNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes))
}

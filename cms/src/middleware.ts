import { NextResponse, type NextRequest } from 'next/server'
import { contentSecurityPolicy, makeNonce } from './lib/csp'

/**
 * A fresh nonce and the policy that names it, for every page. Next reads the
 * nonce from the request's policy header and puts it on the scripts it
 * writes, which is why the root layout renders per request.
 */
export function middleware(request: NextRequest) {
  const policy = contentSecurityPolicy({
    nonce: makeNonce(),
    development: process.env.NODE_ENV === 'development',
    siteOrigin: process.env.SITE_ORIGIN,
  })
  const headers = new Headers(request.headers)
  headers.set('Content-Security-Policy', policy)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('Content-Security-Policy', policy)
  return response
}

export const config = {
  matcher: [
    {
      // Pages only: the API answers JSON, and static files carry no markup.
      source: '/((?!api/|_next/static|_next/image|tinymce/|favicon.ico).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
}

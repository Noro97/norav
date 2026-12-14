import { isIP } from 'node:net'
import { getSession, touchSession, type SessionUser } from './session'
import { isSameOrigin, unauthorized, forbidden, fail } from './http'
import type { NextResponse } from 'next/server'

export type AuthResult = { user: SessionUser; sessionId: string } | { response: NextResponse }

/**
 * Gate for every admin route: a valid session, and — for anything that writes —
 * a same-origin request within the session's write limit.
 */
export async function requireUser(request: Request): Promise<AuthResult> {
  const mutating = request.method !== 'GET' && request.method !== 'HEAD'
  if (mutating && !isSameOrigin(request)) return { response: forbidden() }

  const session = await getSession()
  if (!session) return { response: unauthorized() }

  const count = await touchSession(session.sessionId, mutating)
  if (!count.allowed) {
    const response = fail(429, {
      code: 'too_many_writes',
      message: `This session made too many changes in a short time, so the server stopped it. Try again in ${Math.ceil(count.retryAfter / 60)} min.`,
    })
    response.headers.set('Retry-After', String(count.retryAfter))
    return { response }
  }
  return session
}

/**
 * The address Vercel's edge saw, first in X-Forwarded-For. Anything that isn't
 * an address falls back to loopback rather than failing the `inet` columns it
 * is written to.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded && isIP(forwarded) ? forwarded : '127.0.0.1'
}

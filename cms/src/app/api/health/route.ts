import { NextResponse } from 'next/server'
import { readSystemHealth } from '@/lib/system-health'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Whether this deployment is actually wired up.
 *
 * A CMS that boots but cannot reach its database looks identical to a healthy
 * one until someone tries to sign in, so this answers the three questions that
 * a fresh deploy actually raises: is the database reachable, have the
 * migrations been applied, and has anything been published yet.
 *
 * Deliberately unauthenticated and deliberately thin: it reports posture, never
 * content, and never why something failed.
 */
export async function GET() {
  try {
    // Named one by one: what the dashboard's reader learns to say later isn't public by default.
    const { database, migrations, publishedVersion, publishedAt, storage } = await readSystemHealth()
    return NextResponse.json(
      { status: 'ok', database, migrations, publishedVersion, publishedAt, storage },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    console.error('[health] database unreachable', error)
    return NextResponse.json(
      { status: 'error', database: 'unreachable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}

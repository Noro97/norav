import { fail, ok } from '@/lib/http'
import { cronAuthorized, runDue, schedulingState } from '@/lib/schedules'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
/** A run can publish a few times over; each publish is a few seconds. */
export const maxDuration = 60

/**
 * Runs the scheduled publishes whose time has come, then publishes each post
 * whose date has come. Vercel calls it every 15 minutes (`schedules` in
 * `vercel.json`), and the GitHub Actions workflow `publish-schedule.yml` stands
 * behind that. Both send `Authorization: Bearer <CRON_SECRET>`.
 *
 * No session: the secret is the only way in, and without one set (of at
 * least 32 characters) nothing runs.
 */
export async function POST(request: Request) {
  const { off } = schedulingState()
  if (off) return fail(503, { code: 'cron_off', message: off })
  if (!cronAuthorized(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return fail(401, { code: 'unauthorized', message: 'Wrong or missing secret.' })
  }
  return ok(await runDue(new Date()))
}

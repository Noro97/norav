/**
 * How often Vercel calls the cron route (`schedules` in `vercel.json`): what
 * the screens promise about when a publish lands. Apart from `schedules.ts`,
 * which reads the database, so the browser can import it.
 */
export const CRON_MINUTES = 15

/** On the free plan a run starts up to its own interval late, so one that is still waiting after two was missed. */
const LATE_AFTER_MS = 2 * CRON_MINUTES * 60_000

/** Whether a publish still waiting at `now` should have gone out already. */
export function isLate(runAt: string, now: number): boolean {
  return now - Date.parse(runAt) > LATE_AFTER_MS
}

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { CRON_MINUTES } from '../schedule-times'

/**
 * What calls the cron route in production is `vercel.json`, which nothing
 * else here reads: a typo in it would only show as publishes that never run.
 */
const config = JSON.parse(readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8')) as {
  crons?: unknown
  schedules?: Record<string, { schedule: string; path?: string; requestMethod?: string }>
}
const publish = config.schedules?.['scheduled-publishes']

describe('the schedule in vercel.json', () => {
  it('calls as often as the screens promise', () => {
    expect(publish?.schedule).toBe(`*/${CRON_MINUTES} * * * *`)
  })

  it('calls a route that exists, by the method it answers', async () => {
    expect(existsSync(path.join(process.cwd(), 'src/app', publish?.path ?? 'missing', 'route.ts'))).toBe(true)
    const route = (await import('@/app/api/cron/publish/route')) as Record<string, unknown>
    expect(publish?.path).toBe('/api/cron/publish')
    expect(route[publish?.requestMethod ?? 'POST']).toBeTypeOf('function')
  })

  it('leaves no older cron beside it, which would run the same thing twice', () => {
    expect(config.crons).toBeUndefined()
  })
})

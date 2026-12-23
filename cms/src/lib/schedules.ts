import { createHash, timingSafeEqual } from 'node:crypto'
import { query, queryOne } from './db'
import { count } from './format'
import type { PublishProblem } from './publish'
import { duePosts, publishPages, type PagesOutcome } from './publish-pages'
import { publishDrafts, type PublishOutcome } from './publish-run'

/**
 * Publishes set for later.
 *
 * A schedule is a row: when, the whole site or some pages, and a note. Nothing
 * in the CMS wakes up on its own, so Vercel calls `POST /api/cron/publish`
 * every 15 minutes with `CRON_SECRET` (`schedules` in `vercel.json`), and that
 * runs every schedule whose time has come through the same publish the button
 * runs. The same call publishes each post whose date has come, on its own.
 * Calls may repeat or overlap: a schedule is claimed once, and a publish of
 * what is already live cuts no version.
 *
 * A schedule can be cancelled or moved until it runs. It runs once: claimed as
 * 'running', then 'done' with the version it cut, or 'failed' with why.
 */

export type ScheduleStatus = 'pending' | 'running' | 'done' | 'failed' | 'cancelled'

export interface Schedule {
  id: string
  runAt: string
  /** Null for the whole site. A page since deleted or moved to the Trash is left out. */
  pages: { id: string; slug: string }[] | null
  note: string | null
  status: ScheduleStatus
  result: ScheduleResult | null
  version: number | null
  createdAt: string
  ranAt: string | null
}

export interface ScheduleResult {
  message: string
  problems?: { path: string; message: string }[]
  unchanged?: boolean
}

/** Whether a schedule would ever run here, and what is missing if not. */
export interface SchedulingState {
  enabled: boolean
  /** Why it's off: shown on the screen until the owner sets it up. */
  off: string | null
  /** Set: a scheduled publish rebuilds the site. Unset: the site catches up at its next load. */
  deployHook: boolean
}

/** A run that started and never finished, after this long, failed. */
const STALE_MINUTES = 10
/** How far ahead a publish can be set. */
const MAX_DAYS_AHEAD = 366
const RECENT = 10
/** Of the function's 60 seconds, how long schedules may start; a publish takes a few. */
const RUN_BUDGET_MS = 40_000
/** Shorter than this, the secret is guessable enough that scheduling stays off. */
export const CRON_SECRET_MIN_LENGTH = 32

export function schedulingState(env: NodeJS.ProcessEnv = process.env): SchedulingState {
  const secret = env.CRON_SECRET ?? ''
  const off = !secret
    ? 'Scheduling is off: CRON_SECRET isn’t set in the CMS’s environment, so nothing would run a scheduled publish. It turns on once the owner adds it.'
    : secret.length < CRON_SECRET_MIN_LENGTH
      ? `Scheduling is off: CRON_SECRET is shorter than ${CRON_SECRET_MIN_LENGTH} characters. A longer one turns it on.`
      : null
  return { enabled: off === null, off, deployHook: Boolean(env.SITE_DEPLOY_HOOK_URL) }
}

/** The cron's secret, compared in constant time. */
export function cronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < CRON_SECRET_MIN_LENGTH || !header) return false
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(header), digest(`Bearer ${secret}`))
}

interface Row {
  id: string
  run_at: string
  page_ids: string[] | null
  note: string | null
  status: ScheduleStatus
  result: ScheduleResult | null
  version: string | null
  created_at: string
  ran_at: string | null
  created_by: string | null
}

const COLUMNS = `id, run_at, page_ids, note, status, result, version::text, created_at, ran_at, created_by`

/**
 * The pages' addresses by id, less any in the Trash. Those aren't in the
 * drafts, so publishing one would take it off the site.
 */
async function pageSlugs(ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map()
  const rows = await query<{ id: string; slug: string }>(
    `select id, slug from pages where id = any($1::uuid[]) and deleted_at is null`,
    [ids],
  )
  return new Map(rows.map((row) => [row.id, row.slug]))
}

async function present(rows: readonly Row[]): Promise<Schedule[]> {
  const slugs = await pageSlugs([...new Set(rows.flatMap((row) => row.page_ids ?? []))])
  return rows.map((row) => ({
    id: row.id,
    runAt: new Date(row.run_at).toISOString(),
    pages: row.page_ids
      ? row.page_ids.flatMap((id) => (slugs.has(id) ? [{ id, slug: slugs.get(id)! }] : []))
      : null,
    note: row.note,
    status: row.status,
    result: row.result,
    version: row.version === null ? null : Number(row.version),
    createdAt: new Date(row.created_at).toISOString(),
    ranAt: row.ran_at ? new Date(row.ran_at).toISOString() : null,
  }))
}

/** Every schedule still to run, soonest first, then the last few that ran or were cancelled. */
export async function listSchedules(): Promise<{ pending: Schedule[]; recent: Schedule[] }> {
  const pending = await query<Row>(
    `select ${COLUMNS} from publish_schedules where status in ('pending', 'running') order by run_at`,
  )
  const recent = await query<Row>(
    `select ${COLUMNS} from publish_schedules
      where status in ('done', 'failed', 'cancelled')
      order by coalesce(ran_at, updated_at) desc limit $1`,
    [RECENT],
  )
  return { pending: await present(pending), recent: await present(recent) }
}

export type ScheduleRefusal = { refused: string }

/** Why a time can't be a schedule's, or null. */
export function refuseTime(runAt: Date, now: Date = new Date()): string | null {
  if (Number.isNaN(runAt.getTime())) return 'That isn’t a date and time.'
  if (runAt.getTime() <= now.getTime()) return 'Choose a time that hasn’t passed. To publish now, use Publish.'
  if (runAt.getTime() > now.getTime() + MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000) return 'Choose a time within a year.'
  return null
}

export async function createSchedule(options: {
  runAt: Date
  pageIds: string[] | null
  note?: string
  createdBy: string | null
  now?: Date
}): Promise<Schedule | ScheduleRefusal> {
  const refused = refuseTime(options.runAt, options.now)
  if (refused) return { refused }
  if (options.pageIds) {
    const found = await pageSlugs(options.pageIds)
    if (options.pageIds.length === 0 || found.size !== new Set(options.pageIds).size) {
      return { refused: 'Choose pages that exist.' }
    }
  }
  const row = await queryOne<Row>(
    `insert into publish_schedules (run_at, page_ids, note, created_by) values ($1, $2, $3, $4) returning ${COLUMNS}`,
    [options.runAt.toISOString(), options.pageIds, options.note?.trim() || null, options.createdBy],
  )
  return (await present([row!]))[0]!
}

/** Moves a schedule that hasn't run. Null when there's no such pending schedule. */
export async function reschedule(id: string, runAt: Date, now?: Date): Promise<Schedule | ScheduleRefusal | null> {
  const refused = refuseTime(runAt, now)
  if (refused) return { refused }
  const row = await queryOne<Row>(
    `update publish_schedules set run_at = $2 where id = $1 and status = 'pending' returning ${COLUMNS}`,
    [id, runAt.toISOString()],
  )
  return row ? (await present([row]))[0]! : null
}

/** Cancels a schedule that hasn't run. False when there's no such pending schedule. */
export async function cancelSchedule(id: string): Promise<boolean> {
  const row = await queryOne(`update publish_schedules set status = 'cancelled' where id = $1 and status = 'pending' returning id`, [id])
  return Boolean(row)
}

export interface CronRun {
  id: string
  status: 'done' | 'failed'
  version?: number
  message: string
}

export interface CronReport {
  ran: CronRun[]
  /** What became of the posts whose date had come. Null when there were none. */
  posts: { status: 'done' | 'failed'; slugs: number; version?: number; message: string } | null
}

const addressed = (problems: PublishProblem[]) =>
  problems.map((problem) => ({ path: `${problem.page}/${problem.block}/${problem.locale}/${problem.path}`, message: problem.message }))

interface Settled {
  status: 'done' | 'failed'
  version?: number
  result: ScheduleResult
}

/** One publish's outcome, as a schedule keeps it. */
function settle(outcome: PublishOutcome | PagesOutcome): Settled {
  if (outcome.ok && outcome.unchanged) {
    return {
      status: 'done',
      version: outcome.version,
      result: { message: `Nothing had changed: the site already showed version ${outcome.version}.`, unchanged: true },
    }
  }
  if (outcome.ok) return { status: 'done', version: outcome.version, result: { message: `Published as version ${outcome.version}.` } }
  if ('restoreLive' in outcome) {
    return {
      status: 'failed',
      result: {
        message: `The site showed a restore of version ${outcome.restoreLive.restoredFrom}. A scheduled publish doesn’t replace a restore: publish by hand to put the drafts live.`,
      },
    }
  }
  if ('reason' in outcome && outcome.reason === 'no_live') {
    return { status: 'failed', result: { message: 'Nothing was live to publish pages on top of. Publish the whole site first.' } }
  }
  const problems = 'problems' in outcome ? outcome.problems : []
  return {
    status: 'failed',
    result: { message: 'Some content would break the site, so nothing was published.', problems: addressed(problems) },
  }
}

/** Publishes the pages a schedule was set for that are still there, and says how many weren't. */
async function runForPages(row: Row, ids: readonly string[]): Promise<Settled> {
  const slugs = [...(await pageSlugs(ids)).values()]
  if (slugs.length === 0) {
    return { status: 'failed', result: { message: 'The pages it was set for are in the Trash or deleted.' } }
  }
  const settled = settle(
    await publishPages({ selection: { pages: slugs }, note: row.note ?? undefined, actorId: row.created_by, keepRestore: true }),
  )
  const gone = new Set(ids).size - slugs.length
  if (gone === 0) return settled
  const left = `Left out ${count(gone, 'page')} that ${gone === 1 ? 'is' : 'are'} in the Trash or deleted.`
  return { ...settled, result: { ...settled.result, message: `${settled.result.message} ${left}` } }
}

async function runOne(row: Row): Promise<CronRun> {
  const note = row.note ?? undefined
  let settled: Settled
  try {
    if (row.page_ids) {
      settled = await runForPages(row, row.page_ids)
    } else {
      settled = settle(await publishDrafts({ note: note ?? 'Scheduled publish', actorId: row.created_by }))
    }
  } catch (error) {
    console.error(`[cron] schedule ${row.id} failed`, error)
    settled = { status: 'failed', result: { message: 'The publish stopped with an error on the server. Try it by hand.' } }
  }
  await query(`update publish_schedules set status = $2, version = $3, result = $4 where id = $1`, [
    row.id,
    settled.status,
    settled.version ?? null,
    JSON.stringify(settled.result),
  ])
  return { id: row.id, status: settled.status, version: settled.version, message: settled.result.message }
}

/**
 * Runs every schedule due at `now`, oldest first, then publishes the posts
 * whose date has come. `now` is the cron's clock, passed in so a test can set it.
 */
export async function runDue(now: Date = new Date()): Promise<CronReport> {
  await query(
    `update publish_schedules
        set status = 'failed', result = $2
      where status = 'running' and ran_at < $1::timestamptz - make_interval(mins => $3)`,
    [now.toISOString(), JSON.stringify({ message: 'The run stopped before it finished. Nothing is known to have been published.' }), STALE_MINUTES],
  )
  const ran: CronRun[] = []
  const started = performance.now()
  // One at a time, so a run cut short by the function's time limit leaves the
  // rest pending for the next call, not stuck as running.
  while (performance.now() - started < RUN_BUDGET_MS) {
    const row = await claimNext(now)
    if (!row) break
    ran.push(await runOne(row))
  }
  return { ran, posts: await publishDuePosts(now) }
}

/** The oldest due schedule, marked running. Skips one another cron holds, so two at once never run the same one. */
async function claimNext(now: Date): Promise<Row | undefined> {
  return queryOne<Row>(
    `update publish_schedules
        set status = 'running', ran_at = $1
      where id = (
        select id from publish_schedules
         where status = 'pending' and run_at <= $1
         order by run_at
         limit 1
         for update skip locked
      )
      returning ${COLUMNS}`,
    [now.toISOString()],
  )
}

const publishPosts = async (posts: readonly string[]) =>
  settle(await publishPages({ selection: { pages: [], posts }, actorId: null }))

/** Together, as one version. If one of them can't go out, one by one, so it doesn't hold the others back. */
async function publishDuePosts(now: Date): Promise<CronReport['posts']> {
  try {
    const posts = await duePosts(undefined, now)
    if (posts.length === 0) return null
    const together = await publishPosts(posts)
    if (together.status === 'done' || posts.length === 1) return postsReport(posts.length, [together])
    const each: Settled[] = []
    for (const post of posts) each.push(await publishPosts([post]))
    return postsReport(posts.length, each)
  } catch (error) {
    console.error('[cron] publishing the posts whose date has come failed', error)
    return { status: 'failed', slugs: 0, message: 'Publishing the posts whose date had come stopped with an error on the server.' }
  }
}

function postsReport(slugs: number, settled: readonly Settled[]): CronReport['posts'] {
  const failed = settled.filter(({ status }) => status === 'failed')
  const lines = (failed.length > 0 ? failed : settled).map(({ result }) =>
    [result.message, ...(result.problems ?? []).map(({ path, message }) => `${path}: ${message}`)].join(' '),
  )
  return {
    status: failed.length > 0 ? 'failed' : 'done',
    slugs,
    version: settled.reduce<number | undefined>((latest, { version }) => version ?? latest, undefined),
    message: lines.join(' '),
  }
}

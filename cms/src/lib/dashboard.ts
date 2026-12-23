import type { WorkspaceView } from './admin-route'
import { listAudit, type AuditEntry } from './audit-log'
import { budgetTrend, type BudgetTrend } from './budget-trend'
import {
  brokenLinks,
  incompleteListings,
  leavingTrash,
  longHidden,
  missingAlt,
  missingShareImages,
  quietFailures,
  translationGaps,
  unusedMedia,
  type HealthCheck,
} from './health'
import { ROOT_SLUG } from './pages'
import { compareWithLive, type DraftsAgainstLive } from './publish-plan'
import { assemblePublication } from './publish'
import { REDIRECTS_LABEL, type ChangeArea } from './publish-restore'
import { readSystemHealth, type SystemHealth } from './system-health'

/** One part of the dashboard, or null when it could not be read: the rest still shows. */
type Part<T> = T | null

export interface DraftChange {
  label: string
  kind: ChangeArea['kind']
  count: number
  view: WorkspaceView | null
}

export interface DashboardPublishing {
  live: DraftsAgainstLive['live']
  next: number
  unchanged: boolean
  problems: DraftsAgainstLive['problems']
  changes: DraftChange[]
}

export type ActivityEntry = Pick<AuditEntry, 'id' | 'summary' | 'createdAt' | 'problem'> & {
  item: { label: string; link: WorkspaceView | null } | null
}

export type CheckName =
  | 'links'
  | 'alt'
  | 'translations'
  | 'listings'
  | 'shareImages'
  | 'hidden'
  | 'unused'
  | 'leaving'
  | 'failures'

export interface Dashboard {
  publishing: Part<DashboardPublishing>
  activity: Part<ActivityEntry[]>
  health: Record<CheckName, Part<HealthCheck>>
  budget: Part<BudgetTrend>
  system: Part<SystemHealth>
}

export const ACTIVITY_LENGTH = 10

async function part<T>(name: string, read: () => Promise<T>): Promise<Part<T>> {
  try {
    return await read()
  } catch (error) {
    console.error(`[dashboard] could not read ${name}`, error)
    return null
  }
}

/** The screen that shows what a changed area names. Null for the whole site. */
export function viewOfChange(label: string): WorkspaceView | null {
  if (label.startsWith('/')) return { kind: 'page', slug: label.slice(1) || ROOT_SLUG }
  if (label === REDIRECTS_LABEL) return { kind: 'redirects' }
  const [scope, name = ''] = label.split(': ')
  if (scope === 'Collection') return name === 'posts' ? { kind: 'posts' } : { kind: 'collection', key: name }
  return scope === 'Settings' && (name === 'profile' || name === 'theme') ? { kind: name } : null
}

async function readPublishing(assembled: ReturnType<typeof assemblePublication>): Promise<DashboardPublishing> {
  const { live, next, unchanged, problems, areas } = await compareWithLive(await assembled)
  return {
    live,
    next,
    unchanged,
    problems,
    changes: areas.map(({ label, kind, count }) => ({ label, kind, count, view: viewOfChange(label) })),
  }
}

async function readActivity(): Promise<ActivityEntry[]> {
  const { entries } = await listAudit({ limit: ACTIVITY_LENGTH })
  // Only what the list shows: an entry's detail can be a whole section, and its address is the audit log's business.
  return entries.map(({ id, summary, createdAt, problem, item }) => ({
    id,
    summary,
    createdAt,
    problem,
    item: item && { label: item.label, link: item.link },
  }))
}

/**
 * Everything the first screen shows, in one read. The drafts are assembled
 * once for all that needs them, and a part that fails is null rather than
 * taking the screen with it. Two things aren't here, since the admin's frame
 * already reads and shares them: whether the live site has caught up, which
 * waits on the network, and the scheduled publishes.
 */
export async function readDashboard(): Promise<Dashboard> {
  const assembled = assemblePublication()
  const [publishing, activity, links, alt, translations, listings, shareImages, hidden, unused, leaving, failures, budget, system] =
    await Promise.all([
      part('publishing', () => readPublishing(assembled)),
      part('activity', readActivity),
      part('links', brokenLinks),
      part('alt text', async () => missingAlt((await assembled).mediaUses)),
      part('translations', translationGaps),
      part('search listings', incompleteListings),
      part('share images', missingShareImages),
      part('hidden sections', () => longHidden()),
      part('unused media', unusedMedia),
      part('the trash', () => leavingTrash()),
      part('quiet failures', quietFailures),
      part('the content budget', budgetTrend),
      part('the system', readSystemHealth),
    ])
  return {
    publishing,
    activity,
    health: { links, alt, translations, listings, shareImages, hidden, unused, leaving, failures },
    budget,
    system,
  }
}

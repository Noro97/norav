'use client'

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { PAGES_VIEW, type WorkspaceView } from '@/lib/admin-route'
import { apiFetch, send } from '@/lib/api-client'
import type { ActivityEntry, Dashboard, DashboardPublishing } from '@/lib/dashboard'
import { count, dateTime, timeAgo } from '@/lib/format'
import { onReturn } from '@/lib/on-return'
import type { SystemHealth } from '@/lib/system-health'
import { useAdmin } from '../shell/admin-context'
import { Notice, openPreview } from '../ui/feedback'
import { focusIsLost, mainRegion } from '../ui/focus'
import { EyeIcon, PagesIcon, PenIcon, TranslateIcon, UploadIcon } from '../ui/icons'
import { ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import { useToast } from '../ui/toast'
import { BudgetTrendChart } from './BudgetTrendChart'
import { HealthChecks } from './HealthChecks'
import { PUBLISHED_EVENT, describeLiveStatus, useLiveStatus } from './LiveStatus'
import { ScheduleLine } from './ScheduleStatus'
import { useSchedules, useSchedulesFailed } from './schedule-store'

/** More changed places than this are counted; the publish dialog lists them all. */
const CHANGES_SHOWN = 6

interface Reading {
  data: Dashboard | null
  /** The last read failed. `data`, if any, is from the one before. */
  failed: boolean
  loading: boolean
  reload: () => void
}

/** The dashboard's one request, made again after a publish and on coming back to the tab. */
function useDashboard(): Reading {
  const [data, setData] = useState<Dashboard | null>(null)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const asked = useRef(0)

  // Quiet when nobody asked: an expired session doesn't open the sign-in dialog.
  const read = useCallback((quiet: boolean) => {
    const ticket = ++asked.current
    setLoading(true)
    void send(() => (quiet ? fetch : apiFetch)('/api/admin/dashboard')).then(({ response, body }) => {
      if (ticket !== asked.current) return
      const next = response?.ok ? (body?.data as Dashboard | undefined) : undefined
      setFailed(!next)
      setLoading(false)
      if (next) setData(next)
    })
  }, [])

  const reload = useCallback(() => read(false), [read])

  useEffect(() => {
    reload()
    const stop = onReturn(() => read(true))
    window.addEventListener(PUBLISHED_EVENT, reload)
    return () => {
      // Whatever is still on its way answers a screen that has gone.
      asked.current += 1
      stop()
      window.removeEventListener(PUBLISHED_EVENT, reload)
    }
  }, [read, reload])

  return { data, failed, loading, reload }
}

/** The admin's first screen: what changed, what is live, and what needs fixing. */
export function DashboardScreen() {
  const { openPublish } = useAdmin()
  const { data, failed, loading, reload } = useDashboard()
  const toast = useToast()
  const publishing = data?.publishing ?? null

  // A retry that worked takes its notice and its button away.
  const retried = useRef(false)
  useEffect(() => {
    if (loading || !retried.current) return
    retried.current = false
    if (!failed && focusIsLost()) mainRegion()?.focus({ preventScroll: true })
  }, [loading, failed])

  function retry() {
    if (loading) return
    retried.current = true
    reload()
  }

  async function preview() {
    const problem = await openPreview()
    if (problem) toast.show({ kind: 'err', message: problem })
  }

  return (
    <>
      <ScreenBar crumbs={['Admin', 'Dashboard']}>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => void preview()}>
          <EyeIcon />
          Preview
        </button>
        {/* Below 900 px the admin's header, right above, has this button. */}
        <button
          type="button"
          className="btn btn-primary btn-sm max-[899px]:hidden"
          onClick={() => openPublish()}
          disabled={publishing?.unchanged === true && !failed}
        >
          Publish
        </button>
      </ScreenBar>
      <div className="screen">
        <ScreenHead title={headline(data)} lede={data && <LastPublish publishing={publishing} />} />
        {failed && (
          <Notice kind="err">
            {data ? 'The dashboard did not refresh, so it may be out of date.' : 'The dashboard did not load.'}{' '}
            <button type="button" className="audit-link" aria-disabled={loading} onClick={retry}>
              {loading ? 'Trying…' : 'Try again'}
            </button>
          </Notice>
        )}
        <QuickActions />
        {!data ? !failed && <Skeleton lines={4} /> : <Parts data={data} />}
      </div>
    </>
  )
}

function Parts({ data }: { data: Dashboard }) {
  return (
    <div className="dash-grid">
      <div className="dash-publishing">
        <Section title="Publishing">
          <Publishing publishing={data.publishing} />
        </Section>
      </div>
      <div className="dash-column dash-health">
        <Section title="Needs a look">
          <HealthChecks checks={data.health} />
        </Section>
        <Section title="Content budget">
          {data.budget ? <BudgetTrendChart trend={data.budget} /> : <Unread what="The content budget" />}
        </Section>
      </div>
      <div className="dash-column dash-history">
        <Section title="Recent activity">
          <Activity entries={data.activity} />
        </Section>
        <Section title="The CMS itself">
          <System system={data.system} />
        </Section>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="dash-section" aria-labelledby={id}>
      <h2 className="dash-title" id={id}>
        {title}
      </h2>
      {children}
    </section>
  )
}

/** A part the server could not read, said where it would have been. */
const Unread = ({ what }: { what: string }) => <p className="m-0 muted">{what} could not be read. Reload to try again.</p>

function headline(data: Dashboard | null): string {
  if (!data?.publishing) return 'Dashboard'
  const { live, unchanged, problems, changes } = data.publishing
  if (problems.length > 0) return `${count(problems.length, 'problem')} to fix first`
  if (!live) return 'Not published yet'
  return unchanged || changes.length === 0 ? 'Everything is live' : `${count(changes.length, 'place')} to publish`
}

function LastPublish({ publishing }: { publishing: DashboardPublishing | null }) {
  if (!publishing) return <>What is live could not be read.</>
  const { live } = publishing
  if (!live) return <>The first publish puts the site’s content online.</>
  return (
    <>
      Version {live.version} went out <time dateTime={live.publishedAt} title={dateTime(live.publishedAt)}>{timeAgo(live.publishedAt)}</time>
      {live.note ? `: “${live.note}”.` : '.'}
      {live.restoredFrom !== null && ` The site shows a restore of version ${live.restoredFrom}.`}
    </>
  )
}

function QuickActions() {
  const { run, go } = useAdmin()
  const actions: { label: string; icon: ReactNode; onClick: () => void }[] = [
    { label: 'New post', icon: <PenIcon />, onClick: () => run('newPost', { kind: 'posts' }) },
    { label: 'New page', icon: <PagesIcon />, onClick: () => run('newPage', PAGES_VIEW) },
    { label: 'Upload files', icon: <UploadIcon />, onClick: () => run('upload', { kind: 'media' }) },
    { label: 'Translations', icon: <TranslateIcon />, onClick: () => go({ kind: 'translations' }) },
  ]
  return (
    <div className="dash-actions" role="group" aria-label="Quick actions">
      {actions.map(({ label, icon, onClick }) => (
        <button key={label} type="button" className="btn btn-outline" onClick={onClick}>
          {icon}
          {label}
        </button>
      ))}
    </div>
  )
}

function Publishing({ publishing }: { publishing: DashboardPublishing | null }) {
  const { openPublish } = useAdmin()
  return (
    <div className="grid gap-4">
      <SiteLine />
      <NextSchedule />
      {!publishing ? (
        <Unread what="What has changed" />
      ) : publishing.problems.length > 0 ? (
        <Notice kind="err">
          {count(publishing.problems.length, 'problem stops', 'problems stop')} the next publish.{' '}
          <button type="button" className="audit-link" onClick={() => openPublish()}>
            Review
          </button>
        </Notice>
      ) : (
        <Changes changes={publishing.changes} />
      )}
    </div>
  )
}

/** Whether the live site has caught up. The navigation announces it, so this only shows it. */
function SiteLine() {
  const status = useLiveStatus()
  const line = status && describeLiveStatus(status)
  if (!line) return null
  return (
    <p className="dash-line">
      <span className={line.dot} aria-hidden="true" />
      <span>
        {line.text}
        {line.help && <span className="block faint">{line.help}</span>}
      </span>
    </p>
  )
}

function NextSchedule() {
  const schedules = useSchedules()
  const failed = useSchedulesFailed()
  const { go } = useAdmin()
  const toast = useToast()
  const next = schedules?.pending[0]
  if (next) {
    return (
      <div className="grid gap-2">
        <ScheduleLine key={next.id} schedule={next} onFeedback={(feedback) => toast.show(feedback)} />
        {schedules.pending.length > 1 && (
          <button type="button" className="row-link underline justify-self-start" onClick={() => go({ kind: 'history' })}>
            and {schedules.pending.length - 1} more in History
          </button>
        )}
      </div>
    )
  }
  if (!schedules && !failed) return null
  return (
    <p className="dash-line">
      <span className="dot dot-off" aria-hidden="true" />
      {schedules ? 'No publish is scheduled.' : 'The scheduled publishes could not be read.'}
    </p>
  )
}

function Changes({ changes }: { changes: DashboardPublishing['changes'] }) {
  const { go, openPublish } = useAdmin()
  if (changes.length === 0) return <p className="m-0 muted">The site shows the drafts exactly.</p>
  const total = changes.reduce((sum, change) => sum + change.count, 0)
  return (
    <div className="grid gap-2">
      <p className="m-0 muted">
        {count(total, 'unpublished change')} in {count(changes.length, 'place')}
      </p>
      <ul className="dash-rows">
        {changes.slice(0, CHANGES_SHOWN).map((change) => (
          <li key={change.label}>
            <ViewLink label={change.label} view={change.kind === 'removed' ? null : change.view} onGo={go} />
            <span className={`badge ${change.kind === 'removed' ? 'badge-danger' : change.kind === 'added' ? 'badge-live' : ''}`}>
              {change.kind === 'removed' ? 'goes away' : change.kind === 'added' ? 'new' : count(change.count, 'change')}
            </span>
          </li>
        ))}
      </ul>
      {changes.length > CHANGES_SHOWN && (
        <button type="button" className="audit-link justify-self-start" onClick={() => openPublish()}>
          See all {changes.length}
        </button>
      )}
    </div>
  )
}

function ViewLink({ label, view, onGo }: { label: string; view: WorkspaceView | null; onGo: (view: WorkspaceView) => void }) {
  if (!view) return <span className="min-w-0">{label}</span>
  return (
    <button type="button" className="audit-link min-w-0 text-left" onClick={() => onGo(view)}>
      {label}
    </button>
  )
}

function Activity({ entries }: { entries: ActivityEntry[] | null }) {
  const { go } = useAdmin()
  if (!entries) return <Unread what="The audit log" />
  if (entries.length === 0) return <p className="m-0 muted">Changes appear here as they are made.</p>
  return (
    <div className="grid gap-3">
      <ol className="dash-activity">
        {entries.map((entry) => (
          <li key={entry.id}>
            <p className="m-0">
              {entry.problem && <span className="badge badge-warn mr-2">Problem</span>}
              {entry.summary}
            </p>
            <p className="dash-activity-meta">
              <time dateTime={entry.createdAt} title={dateTime(entry.createdAt)}>
                {timeAgo(entry.createdAt)}
              </time>
              {entry.item && <ViewLink label={entry.item.label} view={entry.item.link} onGo={go} />}
            </p>
          </li>
        ))}
      </ol>
      <button type="button" className="audit-link justify-self-start" onClick={() => go({ kind: 'audit' })}>
        Open the audit log
      </button>
    </div>
  )
}

const STORAGE: Record<SystemHealth['storage'], string> = { blob: 'Vercel Blob', local: 'This computer’s disk' }

function System({ system }: { system: SystemHealth | null }) {
  if (!system) {
    return <Notice kind="err">The CMS could not read its own health. Check the database.</Notice>
  }
  return (
    <dl className="dash-facts">
      <div>
        <dt>Database</dt>
        <dd>
          <span className="dot" aria-hidden="true" /> Reachable
        </dd>
      </div>
      <div>
        <dt>Migrations applied</dt>
        <dd className="mono">{system.migrations}</dd>
      </div>
      <div>
        <dt>Files stored in</dt>
        <dd>{STORAGE[system.storage]}</dd>
      </div>
    </dl>
  )
}

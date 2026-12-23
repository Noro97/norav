'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { dateTime, timeAgo } from '@/lib/format'
import { useAdmin } from '../shell/admin-context'
import { FeedbackNotice, LoadFailed, Notice, type Feedback } from '../ui/feedback'
import { ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import { CopyIcon, EyeIcon, HistoryIcon, DownloadIcon } from '../ui/icons'
import { CopyDialog } from '../admin/CopyDialog'
import { ScheduleList } from '../admin/ScheduleList'
import { VersionBrowser } from '../admin/VersionBrowser'
import { VersionCompare, type Side } from '../admin/VersionCompare'
import { RestoreDialog } from './RestoreDialog'

interface Publication {
  version: number
  publishedAt: string
  note: string | null
  checksum: string
  restoredFrom: number | null
  author: string | null
  /** What the deploy hook answered after it. Null before the CMS kept that. */
  deployHook: 'triggered' | 'failed' | 'not_configured' | null
  /** What a publish of some pages took. Null for the whole site. */
  scope: { pages: string[]; posts: string[] } | null
}

/** A page publish names what it took; a publish of everything doesn't. */
function scopeLabel(scope: NonNullable<Publication['scope']>): string {
  const pages = scope.pages.map((slug) => (slug === 'home' ? '/' : `/${slug}`))
  const posts = scope.posts.length > 0 ? [`${scope.posts.length} ${scope.posts.length === 1 ? 'post' : 'posts'}`] : []
  return `only ${[...pages, ...posts].join(', ')}`
}

/** The deploy hook's answer, as History shows it beside a version. */
const DEPLOY_HOOK: Record<NonNullable<Publication['deployHook']>, { label: string; className: string; title: string }> = {
  triggered: { label: 'site rebuilt', className: 'badge', title: 'The deploy hook started a rebuild of the site.' },
  failed: {
    label: 'rebuild failed',
    className: 'badge badge-danger',
    title: 'The deploy hook answered with an error or not at all. The site caught up at its next deploy.',
  },
  not_configured: {
    label: 'no deploy hook',
    className: 'badge badge-warn',
    title: 'No deploy hook was set, so the site caught up at its next deploy.',
  },
}

type Drafts = 'match' | 'differ' | 'blocked'

/**
 * Every version the site has shown, and a way back to any of them.
 *
 * A restore publishes the old content again as a new version, so the list only
 * grows, and undoing a restore is one more restore.
 */
export function HistoryScreen() {
  const { reloadPages, refreshPlan, openPublish } = useAdmin()
  const [publications, setPublications] = useState<Publication[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [drafts, setDrafts] = useState<Drafts>('match')
  const [restoreLive, setRestoreLive] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [restoring, setRestoring] = useState<number | null>(null)
  const [browsing, setBrowsing] = useState<number | null>(null)
  const [copying, setCopying] = useState<number | null>(null)
  const [compare, setCompare] = useState<{ from: Side; to: Side } | null>(null)
  const [comparing, setComparing] = useState(false)

  const load = useCallback(async () => {
    const response = await apiFetch('/api/admin/publications').catch(() => null)
    const body = response?.ok ? await response.json().catch(() => null) : null
    setFailed(!body?.data?.publications)
    if (!body?.data?.publications) return
    setPublications(body.data.publications)
    setDrafts(body.data.drafts)
    setRestoreLive(body.data.restoreLive)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const live = publications?.[0]
  const sides: Side[] = ['drafts', ...(publications ?? []).map((publication) => publication.version)]
  const previous = publications?.[1]
  const pair = compare ?? { from: previous?.version ?? live?.version ?? 'drafts', to: previous && live ? live.version : 'drafts' }
  const copied = async (next: Feedback) => {
    setBrowsing(null)
    setCopying(null)
    setFeedback(next)
    await load()
    void reloadPages()
    void refreshPlan()
  }

  return (
    <>
      <ScreenBar crumbs={['Site', 'History']} />
      <div className="screen" style={{ maxWidth: 960 }}>
        <ScreenHead
          title="History"
          lede="Every publish is kept. Restoring one publishes its content again as a new version; nothing is rewritten, so a restore is undone by restoring the version it replaced. Copying one into the drafts changes nothing on the site until you publish."
          aside={
            <a className="btn btn-outline btn-sm" href="/api/admin/export" download>
              <DownloadIcon />
              Download the drafts
            </a>
          }
        />

        {live && <DraftsNote live={live} drafts={drafts} restoreLive={restoreLive} onPublish={() => openPublish()} />}
        <FeedbackNotice feedback={feedback} />
        <ScheduleList onFeedback={setFeedback} />

        {publications && publications.length > 0 && (
          <form
            className="compare-bar"
            aria-label="Compare two versions"
            onSubmit={(event) => {
              event.preventDefault()
              setCompare(pair)
              setComparing(true)
            }}
          >
            <span className="label-mono">Compare</span>
            <select
              className="input input-mono"
              aria-label="From"
              value={String(pair.from)}
              onChange={(event) => setCompare({ ...pair, from: readSide(event.target.value) })}
            >
              {sides.map((side) => (
                <option key={side} value={side}>
                  {sideLabel(side, live?.version)}
                </option>
              ))}
            </select>
            <span aria-hidden="true">→</span>
            <select
              className="input input-mono"
              aria-label="To"
              value={String(pair.to)}
              onChange={(event) => setCompare({ ...pair, to: readSide(event.target.value) })}
            >
              {sides.map((side) => (
                <option key={side} value={side}>
                  {sideLabel(side, live?.version)}
                </option>
              ))}
            </select>
            <button type="submit" className="btn btn-outline btn-sm" disabled={pair.from === pair.to}>
              Show the changes
            </button>
          </form>
        )}

        {failed && <LoadFailed message="The history did not load." onRetry={() => void load()} />}
        {!publications ? (
          !failed && <Skeleton lines={3} />
        ) : publications.length === 0 ? (
          <div className="empty">
            <h2>Nothing published yet</h2>
            <p>The first publish becomes version 1. Every later one is added above it.</p>
            <button type="button" className="btn btn-primary" onClick={() => openPublish()}>
              Publish the first version
            </button>
          </div>
        ) : (
          <ol className="m-0 grid list-none gap-0 p-0" aria-label="Versions, newest first">
            {publications.map((publication) => (
              <li
                key={publication.version}
                className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-x-5 gap-y-1 border-t border-tertiary-line py-5 max-sm:grid-cols-[4rem_minmax(0,1fr)]"
              >
                <span
                  className="font-display text-heading-small leading-none font-black tabular-nums"
                  style={{ color: publication === live ? 'var(--color-tertiary-fg)' : 'var(--color-tertiary-muted)' }}
                >
                  v{publication.version}
                </span>
                <div className="grid min-w-0 gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-tertiary-fg">{dateTime(publication.publishedAt)}</strong>
                    <span className="faint" style={{ fontSize: '0.8125rem' }}>
                      {timeAgo(publication.publishedAt)}
                    </span>
                    {publication === live && (
                      <span className="badge badge-live">
                        <span className="dot" aria-hidden="true" />
                        Live
                      </span>
                    )}
                    {publication.restoredFrom !== null && (
                      <span className="badge">restore of v{publication.restoredFrom}</span>
                    )}
                    {publication.scope && <span className="badge">{scopeLabel(publication.scope)}</span>}
                    {publication.deployHook && (
                      <span
                        className={DEPLOY_HOOK[publication.deployHook].className}
                        title={DEPLOY_HOOK[publication.deployHook].title}
                      >
                        {DEPLOY_HOOK[publication.deployHook].label}
                      </span>
                    )}
                  </div>
                  <p className="m-0 muted" style={{ fontSize: '0.9375rem' }}>
                    {publication.note ?? <span className="faint">No note</span>}
                  </p>
                  <span className="mono faint">{publication.author ?? 'a script'}</span>
                </div>
                <div className="version-actions col-start-2">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBrowsing(publication.version)}>
                    <EyeIcon />
                    Open
                  </button>
                  <a
                    className="btn btn-ghost btn-sm"
                    href={`/api/admin/publications/${publication.version}/export`}
                    download
                    aria-label={`Download version ${publication.version} as JSON`}
                  >
                    <DownloadIcon />
                    JSON
                  </a>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setFeedback(null)
                      setCopying(publication.version)
                    }}
                  >
                    <CopyIcon />
                    Copy into drafts…
                  </button>
                  {publication !== live && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={restoring !== null}
                      onClick={() => {
                        setFeedback(null)
                        setRestoring(publication.version)
                      }}
                    >
                      <HistoryIcon />
                      Restore…
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      {browsing !== null && (
        <VersionBrowser version={browsing} onClose={() => setBrowsing(null)} onCopied={(next) => void copied(next)} />
      )}
      {copying !== null && (
        <CopyDialog
          version={copying}
          scope={{ kind: 'site' }}
          label="the whole site"
          onClose={() => setCopying(null)}
          onCopied={(next) => void copied(next)}
        />
      )}
      {comparing && compare && <VersionCompare from={compare.from} to={compare.to} onClose={() => setComparing(false)} />}
      {restoring !== null && (
        <RestoreDialog
          version={restoring}
          onClose={() => setRestoring(null)}
          onRestored={async (message) => {
            setRestoring(null)
            setFeedback({ kind: 'ok', message })
            await load()
            void refreshPlan()
          }}
        />
      )}
    </>
  )
}

const readSide = (value: string): Side => (value === 'drafts' ? 'drafts' : Number(value))
const sideLabel = (side: Side, live: number | undefined) =>
  side === 'drafts' ? 'the drafts' : side === live ? `v${side} (live)` : `v${side}`

/** The one thing about the drafts this screen has to say: whether publishing would change the site. */
function DraftsNote({
  live,
  drafts,
  restoreLive,
  onPublish,
}: {
  live: Publication
  drafts: Drafts
  /** The version a restore put back, while the site shows it. */
  restoreLive: number | null
  onPublish: () => void
}) {
  if (drafts === 'match') return <Notice kind="ok">The drafts match the live site, version {live.version}.</Notice>
  if (drafts === 'blocked') {
    return (
      <Notice kind="warn">
        The drafts can’t be published as they are.{' '}
        <button type="button" className="row-link underline" onClick={onPublish}>
          See why
        </button>
      </Notice>
    )
  }
  if (restoreLive !== null) {
    return (
      <Notice kind="warn">
        The site shows a restore of version {restoreLive}. The drafts weren’t restored, so publishing puts them live in
        its place. Change them first if they should match.
      </Notice>
    )
  }
  return (
    <Notice kind="warn">
      The drafts hold changes that aren’t live yet.{' '}
      <button type="button" className="row-link underline" onClick={onPublish}>
        Review and publish
      </button>
    </Notice>
  )
}

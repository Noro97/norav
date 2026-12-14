'use client'

import { useCallback, useEffect, useState } from 'react'
import { dateTime, timeAgo } from '@/lib/format'
import { useAdmin } from '../shell/admin-context'
import { FeedbackNotice, Notice, type Feedback } from '../ui/feedback'
import { ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import { HistoryIcon } from '../ui/icons'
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
  const { refreshPlan, openPublish } = useAdmin()
  const [publications, setPublications] = useState<Publication[] | null>(null)
  const [drafts, setDrafts] = useState<Drafts>('match')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [restoring, setRestoring] = useState<number | null>(null)

  const load = useCallback(async () => {
    const response = await fetch('/api/admin/publications').catch(() => null)
    if (!response?.ok) {
      setFeedback({ kind: 'err', message: 'The history did not load. Reload to try again.' })
      setPublications((current) => current ?? [])
      return
    }
    const body = await response.json()
    setPublications(body.data.publications)
    setDrafts(body.data.drafts)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const live = publications?.[0]

  return (
    <>
      <ScreenBar crumbs={['Site', 'History']} />
      <div className="screen" style={{ maxWidth: 960 }}>
        <ScreenHead
          title="History"
          lede="Every publish is kept. Restoring one publishes its content again as a new version; nothing is rewritten, so a restore is undone by restoring the version it replaced."
        />

        {live && <DraftsNote live={live} drafts={drafts} onPublish={() => openPublish()} />}
        <FeedbackNotice feedback={feedback} />

        {!publications ? (
          <Skeleton lines={3} />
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
                className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-start gap-x-5 gap-y-1 border-t border-tertiary-line py-5 max-sm:grid-cols-[4rem_minmax(0,1fr)]"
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
                {publication !== live && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm max-sm:col-start-2 max-sm:justify-self-start"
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
              </li>
            ))}
          </ol>
        )}
      </div>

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

/** The one thing about the drafts this screen has to say: whether publishing would change the site. */
function DraftsNote({ live, drafts, onPublish }: { live: Publication; drafts: Drafts; onPublish: () => void }) {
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
  if (live.restoredFrom !== null) {
    return (
      <Notice kind="warn">
        The site shows version {live.version}, a restore of version {live.restoredFrom}. The drafts weren’t restored, so
        publishing puts them live in its place. Change them first if they should match.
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

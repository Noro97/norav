'use client'

import { useState } from 'react'
import { count, dateTime, timeAgo } from '@/lib/format'
import { useConfirm } from '../ui/confirm'
import { Notice } from '../ui/feedback'
import { send, type SessionRow } from './account-api'

interface Props {
  sessions: SessionRow[]
  onChanged: () => void
}

/** Every browser signed in to the admin, and a way to end any but this one. */
export function SessionsPanel({ sessions, onChanged }: Props) {
  const confirm = useConfirm()
  const [busy, setBusy] = useState<string | null>(null)
  const [result, setResult] = useState<{ kind: 'ok' | 'err'; message: string } | null>(null)
  const others = sessions.filter((session) => !session.current)

  async function revoke(session: SessionRow) {
    setBusy(session.id)
    setResult(null)
    const outcome = await send(`/api/admin/account/sessions/${session.id}`, 'DELETE')
    setBusy(null)
    setResult(outcome.ok ? { kind: 'ok', message: `${session.device} is signed out.` } : { kind: 'err', message: outcome.message })
    onChanged()
  }

  async function revokeOthers() {
    const yes = await confirm({
      title: 'Sign out everywhere else?',
      body: `${count(others.length, 'other session')} will end. Getting back in there takes the password again.`,
      confirmLabel: 'Sign them out',
      danger: true,
    })
    if (!yes) return
    setBusy('others')
    setResult(null)
    const outcome = await send<{ signedOut: number }>('/api/admin/account/sessions', 'DELETE')
    setBusy(null)
    setResult(
      outcome.ok
        ? { kind: 'ok', message: `${count(outcome.data.signedOut, 'session')} signed out.` }
        : { kind: 'err', message: outcome.message },
    )
    onChanged()
  }

  return (
    <section className="panel" aria-labelledby="sessions-title">
      <div className="panel-head">
        <h2 className="panel-title" id="sessions-title">
          Sessions
        </h2>
        {others.length > 0 && (
          <button type="button" className="btn btn-outline btn-sm" disabled={busy !== null} onClick={() => void revokeOthers()}>
            {busy === 'others' ? 'Signing out…' : 'Sign out everywhere else'}
          </button>
        )}
      </div>
      <div className="panel-body">
        <p className="m-0 muted">A session lasts 30 days from sign-in. Places come from the host’s own headers, so a local session has none.</p>
        {result && <Notice kind={result.kind}>{result.message}</Notice>}
        <ul className="session-list" aria-label="Open sessions">
          {sessions.map((session) => (
            <li key={session.id} className="session-row" data-current={session.current || undefined}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-tertiary-fg">{session.device}</strong>
                  {session.current && (
                    <span className="badge badge-live">
                      <span className="dot" aria-hidden="true" />
                      This browser
                    </span>
                  )}
                </div>
                <p className="session-meta">
                  {[session.location, session.ip].filter(Boolean).join(' · ') || 'No address kept'}
                </p>
                <p className="session-meta">
                  Signed in <time dateTime={session.createdAt}>{dateTime(session.createdAt)}</time> · last seen{' '}
                  <time dateTime={session.lastSeenAt} title={dateTime(session.lastSeenAt)}>
                    {timeAgo(session.lastSeenAt)}
                  </time>
                </p>
              </div>
              {!session.current && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={busy !== null}
                  aria-label={`Sign out ${session.device}, signed in ${dateTime(session.createdAt)}`}
                  onClick={() => void revoke(session)}
                >
                  {busy === session.id ? 'Signing out…' : 'Sign out'}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

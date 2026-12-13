'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { EyeIcon } from './icons'

export interface Feedback {
  kind: 'ok' | 'err' | 'warn'
  message: string
  /** Field-level reasons a save was refused. */
  details?: string[]
}

const DOT: Record<Feedback['kind'], string> = { ok: 'dot', warn: 'dot dot-warn', err: 'dot dot-danger' }

/** What happened, or what needs attention, in one sentence and a list. */
export function Notice({
  kind,
  children,
  details,
  role,
}: {
  kind: Feedback['kind']
  children: ReactNode
  details?: string[]
  role?: 'status' | 'alert'
}) {
  return (
    <div className={`notice notice-${kind}`} role={role ?? (kind === 'err' ? 'alert' : 'status')}>
      <span className={DOT[kind]} aria-hidden="true" />
      <div className="min-w-0">
        {children}
        {details && details.length > 0 && (
          <ul>
            {details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export function FeedbackNotice({ feedback }: { feedback: Feedback | null }) {
  if (!feedback) return null
  return (
    <Notice kind={feedback.kind} details={feedback.details}>
      {feedback.message}
    </Notice>
  )
}

/**
 * Whether the form on screen is saved, in the bar beside Save. Always there,
 * so the state is read without looking for it.
 */
export function SaveState({ dirty, saving }: { dirty: boolean; saving?: boolean }) {
  const label = saving ? 'Saving…' : dirty ? 'Unsaved' : 'Saved'
  return (
    <span className={`badge ${dirty && !saving ? 'badge-warn' : ''}`} role="status" aria-live="polite">
      <span className={`dot ${dirty || saving ? 'dot-warn' : ''}`} aria-hidden="true" />
      {label}
    </span>
  )
}

/**
 * Opens the draft in the real site, in a new tab: the site renders it, so the
 * preview is the page, not an approximation of it.
 */
export function PreviewButton({ slug, disabled }: { slug?: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!error) return
    const timer = window.setTimeout(() => setError(null), 6000)
    return () => window.clearTimeout(timer)
  }, [error])

  async function open() {
    setBusy(true)
    setError(null)
    // Opened before the request so the browser attributes the tab to the
    // click; a tab opened from a promise is a popup, and gets blocked.
    const tab = window.open('', '_blank')
    try {
      const response = await fetch('/api/admin/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ page: slug }),
      })
      const body = await response.json().catch(() => null)
      if (!response.ok) {
        tab?.close()
        setError(body?.error?.message ?? 'Could not open a preview.')
        return
      }
      if (tab) tab.location.href = body.data.url
    } catch {
      tab?.close()
      setError('Could not reach the server.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost"
        disabled={disabled || busy}
        onClick={() => void open()}
        title="Open the saved draft on the site, in a new tab"
      >
        <EyeIcon />
        {busy ? 'Opening…' : 'Preview'}
      </button>
      {error && (
        <span className="badge badge-danger" role="alert">
          {error}
        </span>
      )}
    </>
  )
}

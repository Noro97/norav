'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { apiFetch, jsonInit } from '@/lib/api-client'
import { clockTime, failureReason } from '@/lib/save-outcome'
import { shownFailure, type SaveStatus } from './autosave'
import { EyeIcon } from './icons'

export interface Feedback {
  kind: 'ok' | 'err' | 'warn'
  message: string
  /** Field-level reasons a save was refused. */
  details?: string[]
  /** One thing to do about it, such as opening what just came back. */
  action?: { label: string; run: () => void }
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
      {feedback.action && (
        <>
          {' '}
          <button type="button" className="row-link underline" onClick={feedback.action.run}>
            {feedback.action.label}
          </button>
        </>
      )}
    </Notice>
  )
}

/** The words for where the screen's saving stands. */
export function saveLabel(status: SaveStatus): string {
  const failure = shownFailure(status)
  if (status.saving) return 'Saving…'
  if (failure) return `Not saved: ${failureReason(failure)}`
  if (status.dirty) return 'Unsaved'
  return status.last.state === 'saved' ? `Saved ${clockTime(status.last.at)}` : 'Saved'
}

/**
 * Whether the screen's edits are saved, in the bar beside Save all. Always
 * there, so the state is read without looking for it, and announced politely
 * as it changes.
 */
export function SaveState({ status }: { status: SaveStatus }) {
  const failure = shownFailure(status)
  const tone = failure ? 'badge-danger' : status.dirty && !status.saving ? 'badge-warn' : ''
  const dot = failure ? 'dot-danger' : status.dirty || status.saving ? 'dot-warn' : ''
  return (
    <span className={`badge save-state ${tone}`} role="status" aria-live="polite">
      <span className={`dot ${dot}`} aria-hidden="true" />
      {saveLabel(status)}
    </span>
  )
}

/**
 * Opens the draft in the real site, in a new tab: the site renders it, so the
 * preview is the page, not an approximation of it. Resolves to what went
 * wrong, or null. Called from a click or a key, so the tab it opens first
 * counts as the person's and isn't blocked as a popup.
 */
export async function openPreview(slug?: string): Promise<string | null> {
  const tab = window.open('', '_blank')
  try {
    const response = await apiFetch('/api/admin/preview', jsonInit('POST', { page: slug }))
    const body = await response.json().catch(() => null)
    if (!response.ok) {
      tab?.close()
      return body?.error?.message ?? 'Could not open a preview.'
    }
    if (tab) tab.location.href = body.data.url
    return null
  } catch {
    tab?.close()
    return 'Could not reach the server.'
  }
}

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
    setError(await openPreview(slug))
    setBusy(false)
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost"
        disabled={disabled || busy}
        onClick={() => void open()}
        title="Open the saved draft on the site, in a new tab (P)"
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

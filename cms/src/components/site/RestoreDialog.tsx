'use client'

import { useCallback, useEffect, useState } from 'react'
import type { ChangeArea } from '@/lib/publish-restore'
import { REBUILD_NOTE } from '@/lib/publish-client'
import { problemLines } from '@/lib/form-errors'
import { Dialog } from '../ui/Dialog'
import { FeedbackNotice, Notice, type Feedback } from '../ui/feedback'
import { ChangeList, Skeleton } from '../ui/screen'
import { announcePublished } from '../admin/LiveStatus'

interface Plan {
  version: number
  live: number
  unchanged: boolean
  problems: { path: string; message: string }[]
  areas: ChangeArea[]
}

/** What putting an old version back would change, and the button that does it. */
export function RestoreDialog({
  version,
  onClose,
  onRestored,
}: {
  version: number
  onClose: () => void
  onRestored: (message: string) => Promise<void>
}) {
  const [plan, setPlan] = useState<Plan | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Feedback | null>(null)

  const look = useCallback(async () => {
    const response = await fetch(`/api/admin/publications/${version}`).catch(() => null)
    const body = await response?.json().catch(() => null)
    if (!response?.ok) {
      setError({ kind: 'err', message: body?.error?.message ?? 'This version could not be compared with the site.' })
      return
    }
    setPlan(body.data)
  }, [version])

  useEffect(() => {
    void look()
  }, [look])

  async function restore() {
    if (!plan) return
    setBusy(true)
    setError(null)
    const response = await fetch(`/api/admin/publications/${version}/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ live: plan.live, ...(note.trim() ? { note: note.trim() } : {}) }),
    }).catch(() => null)
    const body = await response?.json().catch(() => null)
    setBusy(false)
    if (!response?.ok) {
      setError({
        kind: 'err',
        message: body?.error?.message ?? 'The restore did not go through.',
        details: problemLines(body?.error?.fields),
      })
      // Something was published in the meantime: show what restoring would do now.
      if (response?.status === 409) await look()
      return
    }
    if (body.data.unchanged) {
      await onRestored(`The site already shows version ${version}’s content. Nothing was published.`)
      return
    }
    announcePublished()
    const rebuild = REBUILD_NOTE[body.data.rebuild as keyof typeof REBUILD_NOTE] ?? ''
    await onRestored(`Version ${version} is live again, as version ${body.data.version}. ${rebuild}`.trim())
  }

  const blocked = !plan || plan.problems.length > 0 || plan.unchanged

  return (
    <Dialog
      title={`Restore version ${version}`}
      subtitle={plan ? `Compared with version ${plan.live}, which is live now.` : 'Comparing with the live site…'}
      wide
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void restore()} disabled={busy || blocked}>
            {busy ? 'Restoring…' : `Restore version ${version}`}
          </button>
        </>
      }
    >
      <div className="grid gap-5">
        <FeedbackNotice feedback={error} />
        {!plan ? (
          !error && <Skeleton lines={2} />
        ) : plan.problems.length > 0 ? (
          <Notice kind="err" details={plan.problems.map((p) => `${p.path}: ${p.message}`)}>
            Version {version} can’t go live again as it is. It would put a broken page on the site.
          </Notice>
        ) : plan.unchanged ? (
          <p className="muted m-0">The site already shows exactly this content. There is nothing to restore.</p>
        ) : (
          <>
            <ChangeList areas={plan.areas} verbs={{ added: 'comes back' }} />
            <p className="field-help">
              Your drafts don’t change. Publishing later puts them live in place of this restore, and the admin asks
              before it does.
            </p>
            <div className="field">
              <label className="field-label" htmlFor="restore-note">
                Note
              </label>
              <input
                id="restore-note"
                className="input"
                value={note}
                maxLength={200}
                placeholder={`Restored version ${version}`}
                onChange={(event) => setNote(event.target.value)}
                disabled={busy}
              />
            </div>
          </>
        )}
      </div>
    </Dialog>
  )
}

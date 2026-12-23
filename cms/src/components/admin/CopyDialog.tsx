'use client'

import { useEffect, useState } from 'react'
import type { ChangeArea } from '@/lib/publish-restore'
import type { CopyReport, CopyScope } from '@/lib/publish-copy'
import { apiFetch, jsonInit, send } from '@/lib/api-client'
import { count } from '@/lib/format'
import { Dialog } from '../ui/Dialog'
import { Notice, type Feedback } from '../ui/feedback'
import { ChangeList, Skeleton } from '../ui/screen'

interface Plan {
  version: number
  live: boolean
  areas: ChangeArea[]
}

function scopeQuery(scope: CopyScope): string {
  if (scope.kind === 'page') return `scope=page&slug=${encodeURIComponent(scope.slug)}`
  if (scope.kind === 'section') return `scope=section&block=${encodeURIComponent(scope.blockId)}`
  return 'scope=site'
}

/** What the copy did, as the screen behind says it. */
export function copyFeedback(report: CopyReport, discard: boolean): Feedback {
  const parts = [
    report.pages && count(report.pages, 'page'),
    report.sections && count(report.sections, 'section'),
    report.rows && count(report.rows, 'row'),
    report.posts && count(report.posts, 'post'),
    report.settings && count(report.settings, 'setting'),
    report.redirects && count(report.redirects, 'redirect'),
  ].filter(Boolean)
  const what = parts.length > 0 ? parts.join(', ') : 'nothing'
  const message = discard
    ? `The drafts are back to what is live: ${what}. The site didn’t change.`
    : `Version ${report.version} is in the drafts: ${what}. The site doesn’t change until you publish.`
  const hidden = report.hidden > 0 ? [`${count(report.hidden, 'thing')} the version didn’t have ${report.hidden === 1 ? 'is' : 'are'} hidden or made a draft, not deleted.`] : []
  const details = [...report.skipped, ...report.notes, ...hidden]
  return { kind: report.skipped.length > 0 ? 'warn' : 'ok', message, details }
}

/**
 * Copying a version, or part of one, into the drafts; with `live`, discarding
 * the drafts. Shows what the drafts would become before anything is written.
 */
export function CopyDialog({
  version,
  scope,
  label,
  onClose,
  onCopied,
}: {
  version: number | 'live'
  scope: CopyScope
  /** What is copied, as a reader names it: "/work", "the case study section", "the whole site". */
  label: string
  onClose: () => void
  onCopied: (feedback: Feedback) => void
}) {
  const [plan, setPlan] = useState<Plan | null>(null)
  const [error, setError] = useState<Feedback | null>(null)
  const [busy, setBusy] = useState(false)
  const discard = version === 'live'
  const asked = scopeQuery(scope)

  useEffect(() => {
    let cancelled = false
    void send(() => apiFetch(`/api/admin/publications/${version}/copy?${asked}`)).then(({ response, body }) => {
      if (cancelled) return
      if (!response?.ok) setError({ kind: 'err', message: body?.error?.message ?? 'This could not be compared with the drafts.' })
      else setPlan(body?.data as unknown as Plan)
    })
    return () => {
      cancelled = true
    }
  }, [version, asked])

  async function copy() {
    setBusy(true)
    setError(null)
    const { response, body } = await send(() =>
      apiFetch(`/api/admin/publications/${version}/copy`, jsonInit('POST', { scope })),
    )
    setBusy(false)
    if (!response?.ok) {
      setError({ kind: 'err', message: body?.error?.message ?? 'Nothing was copied.' })
      return
    }
    onCopied(copyFeedback(body?.data as unknown as CopyReport, discard))
  }

  const title = discard ? `Discard the drafts of ${label}` : `Copy ${label} into the drafts`
  const nothing = plan !== null && plan.areas.length === 0
  return (
    <Dialog
      wide
      title={title}
      subtitle={
        plan
          ? discard
            ? `Back to version ${plan.version}, which is live.`
            : `From version ${plan.version}${plan.live ? ', which is live' : ''}.`
          : 'Comparing with the drafts…'
      }
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${discard ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => void copy()}
            disabled={busy || !plan || nothing}
          >
            {busy ? 'Writing the drafts…' : discard ? 'Discard the drafts' : 'Copy into the drafts'}
          </button>
        </>
      }
    >
      {error && <Notice kind={error.kind}>{error.message}</Notice>}
      {!plan ? (
        !error && <Skeleton lines={2} />
      ) : nothing ? (
        <p className="muted m-0">The drafts already hold exactly this. There is nothing to {discard ? 'discard' : 'copy'}.</p>
      ) : (
        <>
          <section className="grid gap-3" aria-label="What the drafts become">
            <h3 className="label-mono m-0">What changes in the drafts</h3>
            <ChangeList areas={plan.areas} verbs={{ added: 'comes back', removed: 'hidden' }} />
          </section>
          <p className="field-help m-0">
            The live site doesn’t change until the next publish. Whatever the drafts hold now is kept as an earlier
            version of each section, row and setting it replaces, so this can be undone from their history.
          </p>
        </>
      )}
    </Dialog>
  )
}

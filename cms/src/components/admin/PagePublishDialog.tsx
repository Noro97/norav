'use client'

import { useCallback, useEffect, useState } from 'react'
import type { PagesPlan } from '@/lib/publish-pages'
import { apiFetch, jsonInit, send } from '@/lib/api-client'
import { REBUILD_NOTE } from '@/lib/publish-client'
import { problemLines } from '@/lib/form-errors'
import { dateTime, timeAgo } from '@/lib/format'
import { pagePath, useAdmin } from '../shell/admin-context'
import { Dialog } from '../ui/Dialog'
import { Notice, type Feedback } from '../ui/feedback'
import { ChangeList, Skeleton } from '../ui/screen'
import { announcePublished } from './LiveStatus'
import { AltWarnings, BudgetMeter, TranslationWarnings } from './PublishChecks'
import { ScheduleDialog } from './ScheduleDialog'

/**
 * Publishes one page on top of what is live: the site as it is, with only this
 * page's drafts in it, checked as a full publish is. Says what stays
 * unpublished elsewhere, so nothing is left behind by surprise.
 */
export function PagePublishDialog({
  slug,
  onClose,
  onPublished,
}: {
  slug: string
  onClose: () => void
  onPublished: (feedback: Feedback) => void
}) {
  const { pages, go, refreshPlan, reloadPages } = useAdmin()
  const [plan, setPlan] = useState<PagesPlan | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Feedback | null>(null)
  const [scheduling, setScheduling] = useState(false)
  const page = pages.find((candidate) => candidate.slug === slug)
  const label = pagePath(slug)

  const look = useCallback(async () => {
    const { response, body } = await send(() => apiFetch(`/api/admin/publish/pages?page=${encodeURIComponent(slug)}`))
    if (!response?.ok) {
      setError({ kind: 'err', message: body?.error?.message ?? 'Could not work out what publishing this page would change.' })
      return
    }
    setPlan(body?.data as unknown as PagesPlan)
  }, [slug])

  useEffect(() => {
    void look()
  }, [look])

  async function publish() {
    if (!plan) return
    setBusy(true)
    setError(null)
    const { response, body } = await send(() =>
      apiFetch(
        '/api/admin/publish/pages',
        jsonInit('POST', { pages: [slug], live: plan.live.version, ...(note.trim() ? { note: note.trim() } : {}) }),
      ),
    )
    setBusy(false)
    if (!response?.ok) {
      setError({ kind: 'err', message: body?.error?.message ?? 'Nothing was published.', details: problemLines(body?.error?.fields) })
      if (response?.status === 409) await look()
      return
    }
    void refreshPlan()
    void reloadPages()
    const data = body?.data as { unchanged: boolean; version: number; rebuild?: keyof typeof REBUILD_NOTE }
    if (data.unchanged) {
      onPublished({ kind: 'ok', message: `${label} already matches the live site. Nothing was published.` })
      return
    }
    announcePublished()
    const removed = plan.pages[0]?.action === 'remove'
    const rebuild = data.rebuild ? REBUILD_NOTE[data.rebuild] : ''
    onPublished({
      kind: 'ok',
      message: `${removed ? `${label} is off the site` : `${label} is live`}, as version ${data.version}. ${rebuild}`.trim(),
    })
  }

  if (scheduling && page) {
    return (
      <ScheduleDialog
        pageIds={[page.id]}
        onClose={() => setScheduling(false)}
        onDone={(message) => onPublished({ kind: 'ok', message })}
      />
    )
  }

  const action = plan?.pages[0]?.action
  const blocked = !plan || plan.unchanged || plan.problems.length > 0 || busy
  return (
    <Dialog
      wide
      title={action === 'remove' ? `Take ${label} off the site` : `Publish ${label}`}
      subtitle={
        plan
          ? `On top of version ${plan.live.version}, live since ${dateTime(plan.live.publishedAt)} (${timeAgo(plan.live.publishedAt)}). Becomes version ${plan.next}.`
          : 'Comparing with the live site…'
      }
      onClose={busy ? () => undefined : onClose}
      dirty={Boolean(note.trim())}
      footer={
        <>
          {page && (
            <button type="button" className="btn btn-outline" onClick={() => setScheduling(true)} disabled={busy}>
              Schedule…
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void publish()} disabled={blocked}>
            {busy ? 'Publishing…' : action === 'remove' ? 'Take it off' : `Publish ${label}`}
          </button>
        </>
      }
    >
      {error && (
        <Notice kind={error.kind} details={error.details}>
          {error.message}
        </Notice>
      )}
      {!plan ? (
        !error && <Skeleton lines={2} />
      ) : (
        <>
          {plan.problems.length > 0 && (
            <Notice kind="err" details={plan.problems.map((problem) => `${problem.path}: ${problem.message}`)}>
              This page can’t be published as it is: it would put a broken page on the site. Fix these and save.
            </Notice>
          )}
          {plan.unchanged ? (
            <p className="muted m-0">{label} already matches the live site. There is nothing to publish.</p>
          ) : (
            <section className="grid gap-3" aria-label="What changes">
              <h3 className="label-mono m-0">What changes</h3>
              {action === 'remove' && (
                <p className="m-0 muted">This page is a draft, so publishing it takes it off the site.</p>
              )}
              <ChangeList areas={plan.areas} />
            </section>
          )}

          <section className="grid gap-3" aria-label="Unpublished elsewhere">
            <h3 className="label-mono m-0">Still unpublished elsewhere</h3>
            {plan.elsewhere.length === 0 ? (
              <p className="m-0 muted">No other page, setting or row has changes waiting.</p>
            ) : (
              <>
                <p className="m-0 muted">These stay as drafts. Publish them from their own pages, or publish the whole site.</p>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {plan.elsewhere.map((area) => (
                    <li key={area.label} className="badge">
                      {area.label}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {!plan.unchanged && (
            <TranslationWarnings
              warnings={plan.translations}
              liveVersion={plan.live.version}
              onOpen={(view) => {
                onClose()
                go(view)
              }}
            />
          )}
          {!plan.unchanged && (
            <AltWarnings
              warnings={plan.alt}
              onOpen={(view) => {
                onClose()
                go(view)
              }}
            />
          )}
          {plan.budget && !plan.unchanged && <BudgetMeter budget={plan.budget} />}

          {!plan.unchanged && plan.problems.length === 0 && (
            <label className="field">
              <span className="field-label">Note</span>
              <input
                className="input"
                value={note}
                maxLength={200}
                placeholder={action === 'remove' ? `Took ${label} off` : `Published ${label}`}
                onChange={(event) => setNote(event.target.value)}
                disabled={busy}
              />
            </label>
          )}
        </>
      )}
    </Dialog>
  )
}

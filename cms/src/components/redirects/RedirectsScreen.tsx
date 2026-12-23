'use client'

import { useCallback, useEffect, useState } from 'react'
import type { FixedRedirect } from '@norav/content-schema'
import { apiFetch, send } from '@/lib/api-client'
import type { ListedRedirect } from '@/lib/redirects'
import { useAdmin } from '../shell/admin-context'
import { useConfirm } from '../ui/confirm'
import { FeedbackNotice, LoadFailed, type Feedback } from '../ui/feedback'
import { PenIcon, PlusIcon, TrashIcon } from '../ui/icons'
import { ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import { RedirectDialog } from './RedirectDialog'

interface Loaded {
  redirects: ListedRedirect[]
  fixed: readonly FixedRedirect[]
}

/**
 * Old addresses that send their readers on. Each is checked against the site
 * as it is: no loops, no shadowing a live page, and it must lead somewhere.
 * One that stops checking out is listed with why, and left out of the next
 * publish rather than holding it. vercel.json's own are listed read-only.
 */
export function RedirectsScreen() {
  const { refreshPlan } = useAdmin()
  const confirm = useConfirm()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [editing, setEditing] = useState<ListedRedirect | 'new' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    const response = await apiFetch('/api/admin/redirects').catch(() => null)
    const body = response?.ok ? await response.json().catch(() => null) : null
    setFailed(!body?.data?.redirects)
    if (body?.data?.redirects) setLoaded(body.data)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function saved(redirect: ListedRedirect, created: boolean, followed: number) {
    setEditing(null)
    const others = followed === 0 ? '' : followed === 1 ? ' The redirect that led to it goes there too.' : ` The ${followed} redirects that led to it go there too.`
    setFeedback({
      kind: 'ok',
      message: `${created ? 'Added' : 'Saved'} the redirect from ${redirect.from}.${others} It goes live with the next publish.`,
    })
    await load()
    void refreshPlan()
  }

  async function remove(redirect: ListedRedirect) {
    const sure = await confirm({
      title: `Delete the redirect from ${redirect.from}?`,
      body: 'This can’t be undone. After the next publish, a link to that address finds nothing there.',
      confirmLabel: 'Delete redirect',
      cancelLabel: 'Keep it',
      danger: true,
    })
    if (!sure) return
    setBusy(redirect.id)
    setFeedback(null)
    const { response, body } = await send(() => apiFetch(`/api/admin/redirects/${redirect.id}`, { method: 'DELETE' }))
    setBusy(null)
    if (!response?.ok) {
      setFeedback({ kind: 'err', message: body?.error?.message ?? 'It was not deleted. Try again.' })
      return
    }
    setFeedback({ kind: 'ok', message: `Deleted the redirect from ${redirect.from}. It leaves the site with the next publish.` })
    await load()
    void refreshPlan()
  }

  const addButton = (
    <button type="button" className="btn btn-primary" onClick={() => setEditing('new')} disabled={!loaded}>
      <PlusIcon />
      Add redirect
    </button>
  )

  return (
    <>
      <ScreenBar crumbs={['Site', 'Redirects']} />
      <div className="screen" style={{ maxWidth: 960 }}>
        <ScreenHead
          title="Redirects"
          lede="Old addresses that send their readers on, in both languages. A change goes live with the next publish."
          aside={loaded && loaded.redirects.length > 0 ? addButton : undefined}
        />
        <FeedbackNotice feedback={feedback} />

        {failed && <LoadFailed message="The redirects did not load." onRetry={() => void load()} />}
        {!loaded ? (
          !failed && <Skeleton lines={3} />
        ) : loaded.redirects.length === 0 ? (
          <div className="empty">
            <h2>No redirects yet</h2>
            <p>Add one when a page moves or goes, so a link to its old address still lands somewhere.</p>
            {addButton}
          </div>
        ) : (
          <ul className="redirect-list" aria-label="Redirects">
            {loaded.redirects.map((redirect) => (
              <li key={redirect.id} className="redirect-row">
                <div className="grid min-w-0 gap-1">
                  <div className="redirect-route">
                    <span>{redirect.from}</span>
                    <span className="redirect-arrow" aria-label="goes to">
                      →
                    </span>
                    <span>{redirect.to}</span>
                    <span className="badge">{redirect.permanent ? 'Permanent' : 'Temporary'}</span>
                  </div>
                  {redirect.note && <span className="muted" style={{ fontSize: '0.875rem' }}>{redirect.note}</span>}
                  {redirect.problem && (
                    <span className="field-error">Not published until this is fixed: {redirect.problem}</span>
                  )}
                </div>
                <div className="redirect-actions">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={busy !== null}
                    onClick={() => setEditing(redirect)}
                    aria-label={`Edit the redirect from ${redirect.from}`}
                  >
                    <PenIcon />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger-text"
                    disabled={busy !== null}
                    onClick={() => void remove(redirect)}
                    aria-label={`Delete the redirect from ${redirect.from}`}
                  >
                    <TrashIcon />
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {loaded && loaded.fixed.length > 0 && (
          <section className="mt-10 grid gap-3" aria-labelledby="fixed-redirects">
            <h2 id="fixed-redirects" className="panel-title">
              Set in the code
            </h2>
            <p className="muted">
              These live in vercel.json and change only with the code. A redirect here can’t start at one of their
              addresses.
            </p>
            <ul className="redirect-list" aria-label="Redirects set in vercel.json">
              {loaded.fixed.map((redirect) => (
                <li key={redirect.from} className="redirect-row">
                  <div className="redirect-route">
                    <span>{redirect.from}</span>
                    <span className="redirect-arrow" aria-label="goes to">
                      →
                    </span>
                    <span>{redirect.to}</span>
                    <span className="badge">{redirect.permanent ? 'Permanent' : 'Temporary'}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {editing && (
        <RedirectDialog
          redirect={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(redirect, followed) => void saved(redirect, editing === 'new', followed)}
        />
      )}
    </>
  )
}

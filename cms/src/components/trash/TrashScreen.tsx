'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch, send } from '@/lib/api-client'
import { dateTime, timeAgo } from '@/lib/format'
import type { TrashItem } from '@/lib/trash'
import { useAdmin, type Admin } from '../shell/admin-context'
import { useConfirm } from '../ui/confirm'
import { FeedbackNotice, LoadFailed, type Feedback } from '../ui/feedback'
import { ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import { UndoIcon, TrashIcon } from '../ui/icons'

const KIND_LABEL: Record<TrashItem['kind'], string> = { page: 'Page', section: 'Section', row: 'Row', post: 'Post' }

/**
 * Pages, sections, rows and posts that were removed. Each goes back where it was, or
 * is deleted for good after a question that says it can't be undone. Files
 * have their own trash in Media.
 */
export function TrashScreen() {
  const admin = useAdmin()
  const { reloadPages, refreshPlan, go } = admin
  const confirm = useConfirm()
  const [items, setItems] = useState<TrashItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    const response = await apiFetch('/api/admin/trash').catch(() => null)
    const body = response?.ok ? await response.json().catch(() => null) : null
    setFailed(!body?.data?.items)
    if (body?.data?.items) setItems(body.data.items)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function restore(item: TrashItem) {
    setBusy(item.id)
    setFeedback(null)
    const { response, body } = await send(() => apiFetch(`/api/admin/trash/${item.kind}/${item.id}`, { method: 'POST' }))
    setBusy(null)
    if (!response?.ok) {
      setFeedback({ kind: 'err', message: body?.error?.message ?? 'It did not come back. Try again.' })
      return
    }
    const note = (body?.data as { note?: string | null } | undefined)?.note
    setFeedback({
      kind: note ? 'warn' : 'ok',
      message: `${itemName(item)} is back in ${item.place}.${note ? ` ${note}` : ''}`,
      action: { label: 'Open it', run: () => openRestored(admin, item) },
    })
    setItems((current) => current?.filter((candidate) => candidate.id !== item.id) ?? null)
    void reloadPages()
    void refreshPlan()
  }

  async function purge(item: TrashItem) {
    if (item.kind === 'page' && item.sections) {
      setFeedback({ kind: 'err', message: holdsSections(item) })
      return
    }
    const sure = await confirm({
      title: `Delete ${itemName(item)} for good?`,
      body: purgeQuestion(item),
      confirmLabel: 'Delete for good',
      cancelLabel: 'Keep it',
      danger: true,
    })
    if (!sure) return
    setBusy(item.id)
    setFeedback(null)
    const unlink = item.kind === 'page' && item.menuItems ? '?unlink=1' : ''
    const { response, body } = await send(() =>
      apiFetch(`/api/admin/trash/${item.kind}/${item.id}${unlink}`, { method: 'DELETE' }),
    )
    setBusy(null)
    if (!response?.ok) {
      setFeedback({ kind: 'err', message: body?.error?.message ?? 'It was not deleted. Try again.' })
      return
    }
    setFeedback({ kind: 'ok', message: `${itemName(item)} is deleted for good.` })
    setItems((current) => current?.filter((candidate) => candidate.id !== item.id) ?? null)
  }

  return (
    <>
      <ScreenBar crumbs={['Site', 'Trash']} />
      <div className="screen" style={{ maxWidth: 960 }}>
        <ScreenHead
          title="Trash"
          lede="Pages, sections, rows and posts you removed. Restoring one puts it back where it was. Files have their own trash in Media."
        />
        <FeedbackNotice feedback={feedback} />

        {failed && <LoadFailed message="The trash did not load." onRetry={() => void load()} />}
        {!items ? (
          !failed && <Skeleton lines={3} />
        ) : items.length === 0 ? (
          <div className="empty">
            <h2>The trash is empty</h2>
            <p>Removing a page, a section, a row or a post puts it here, so it can come back.</p>
            <button type="button" className="btn btn-outline" onClick={() => go({ kind: 'media', section: 'trash' })}>
              Open the files’ trash
            </button>
          </div>
        ) : (
          <ul className="trash-list" aria-label="Removed, the latest first">
            {items.map((item) => (
              <li key={`${item.kind}-${item.id}`} className="trash-row">
                <div className="grid min-w-0 gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge">{KIND_LABEL[item.kind]}</span>
                    <strong className="row-name text-tertiary-fg">{item.title || item.type}</strong>
                  </div>
                  <span className="muted" style={{ fontSize: '0.875rem' }}>
                    {item.kind === 'page' ? (
                      sectionCount(item.sections ?? 0)
                    ) : (
                      <>
                        {item.title && item.kind === 'section' ? `${item.type} on ` : ''}
                        <span className={item.kind === 'section' ? 'mono' : undefined}>{item.place}</span>
                      </>
                    )}
                    {' · '}
                    <span title={dateTime(item.deletedAt)}>removed {timeAgo(item.deletedAt)}</span>
                  </span>
                </div>
                <div className="trash-actions">
                  {item.restorable ? (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={busy !== null}
                      onClick={() => void restore(item)}
                      aria-label={`Restore ${itemName(item)}`}
                    >
                      <UndoIcon />
                      Restore
                    </button>
                  ) : (
                    <span className="muted" style={{ fontSize: '0.8125rem' }}>
                      Its kind is gone from the CMS
                    </span>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger-text"
                    disabled={busy !== null}
                    onClick={() => void purge(item)}
                    aria-label={`Delete ${itemName(item)} for good`}
                  >
                    <TrashIcon />
                    Delete for good
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

function itemName(item: TrashItem): string {
  if (item.kind === 'page') return `the page ${item.title}`
  return item.title ? `“${item.title}”` : `the ${item.type} ${item.kind}`
}

function sectionCount(count: number): string {
  if (count === 0) return 'No sections'
  return count === 1 ? '1 section, which comes back with it' : `${count} sections, which come back with it`
}

function holdsSections(item: TrashItem): string {
  const count = item.sections === 1 ? '1 section' : `${item.sections} sections`
  return `The page ${item.title} still holds ${count}. Restore it, then move or remove them first.`
}

function purgeQuestion(item: TrashItem): string {
  if (item.kind !== 'page') {
    return 'This can’t be undone. Its text in every language goes with it, and the trash won’t have it any more.'
  }
  const menu = item.menuItems
    ? ` ${item.menuItems === 1 ? 'The menu item that links to it goes' : `The ${item.menuItems} menu items that link to it go`} to the trash too.`
    : ''
  return `This can’t be undone. Its search listing in every language goes with it.${menu}`
}

function openRestored({ reveal, go }: Admin, item: TrashItem) {
  if (item.kind === 'page') go({ kind: 'page', slug: item.parent })
  else if (item.kind === 'section') reveal({ kind: 'section', slug: item.parent, id: item.id })
  else if (item.kind === 'row') reveal({ kind: 'row', collection: item.parent, id: item.id })
  else go({ kind: 'posts', id: item.id })
}

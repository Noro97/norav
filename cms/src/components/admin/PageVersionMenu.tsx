'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { apiFetch, jsonInit, send } from '@/lib/api-client'
import { problemLines } from '@/lib/form-errors'
import { pagePath, useAdmin } from '../shell/admin-context'
import { Dialog } from '../ui/Dialog'
import { Notice, type Feedback } from '../ui/feedback'
import { ArrowDownIcon } from '../ui/icons'
import { useToast } from '../ui/toast'
import { announcePublished } from './LiveStatus'
import { CopyDialog } from './CopyDialog'
import { PagePublishDialog } from './PagePublishDialog'
import { ScheduleDialog } from './ScheduleDialog'

type Open = 'publish' | 'schedule' | 'unpublish' | 'discard-page' | 'discard-section' | null

/**
 * What can happen to this page apart from editing it: publish it alone, set
 * that for later, take it off the site, or throw its drafts away. One menu in
 * the editor's bar, so the bar keeps its Save.
 */
export function PageVersionMenu({
  slug,
  section,
  disabled,
  unsaved = false,
  onChanged,
}: {
  slug: string
  /** The section on screen, whose drafts can be discarded on their own. */
  section: { id: string; label: string } | null
  disabled?: boolean
  /** The editor holds edits not yet saved. Publishing and discarding work on what is saved, so they wait. */
  unsaved?: boolean
  /** The drafts changed under the editor: it reads them again. */
  onChanged: () => void
}) {
  const { pages } = useAdmin()
  const toast = useToast()
  const [menu, setMenu] = useState(false)
  const [open, setOpen] = useState<Open>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const page = pages.find((candidate) => candidate.slug === slug)
  const label = pagePath(slug)

  useEffect(() => {
    if (!menu) return
    wrapRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus()
    const onDown = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setMenu(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [menu])

  function onMenuKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = Array.from(wrapRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])
    const at = items.indexOf(document.activeElement as HTMLElement)
    const next: Record<string, number> = {
      ArrowDown: (at + 1) % items.length,
      ArrowUp: (at - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault()
      setMenu(false)
      buttonRef.current?.focus()
      return
    }
    const target = next[event.key]
    if (target === undefined) return
    event.preventDefault()
    items[target]?.focus()
  }

  const choose = (next: Open) => {
    // The item is about to unmount: the dialog takes its focus from the button, and gives it back there.
    buttonRef.current?.focus()
    setMenu(false)
    setOpen(next)
  }
  const done = (feedback: Feedback, changed = false) => {
    setOpen(null)
    toast.show({ message: [feedback.message, ...(feedback.details ?? [])].join(' '), kind: feedback.kind })
    if (changed) onChanged()
  }

  const item = (next: Open, text: string, danger = false, waitsForSave = false) => (
    <button
      type="button"
      role="menuitem"
      className={`menu-item${danger ? ' menu-item-danger' : ''}`}
      onClick={() => choose(next)}
      disabled={waitsForSave && unsaved}
    >
      {text}
    </button>
  )

  return (
    <div className="menu-wrap" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="btn btn-outline"
        aria-haspopup="menu"
        aria-expanded={menu}
        aria-controls={menu ? menuId : undefined}
        onClick={() => setMenu((current) => !current)}
        disabled={disabled || !page}
      >
        Page
        <ArrowDownIcon />
      </button>
      {menu && (
        <div className="menu" role="menu" id={menuId} aria-label={`${label}: publish and drafts`} onKeyDown={onMenuKey}>
          {unsaved && <p className="menu-note">Save first: publishing and discarding work on what is saved.</p>}
          {item('publish', page?.status === 'published' ? `Publish ${label} alone…` : `Take ${label} off the site…`, false, true)}
          {item('schedule', `Schedule ${label}…`)}
          {page?.status === 'published' && item('unpublish', 'Unpublish…', true, true)}
          <hr className="menu-rule" />
          {item('discard-page', 'Discard this page’s drafts…', true, true)}
          {section && item('discard-section', 'Discard this section’s drafts…', true, true)}
        </div>
      )}

      {open === 'publish' && <PagePublishDialog slug={slug} onClose={() => setOpen(null)} onPublished={(feedback) => done(feedback, true)} />}
      {open === 'schedule' && page && (
        <ScheduleDialog pageIds={[page.id]} onClose={() => setOpen(null)} onDone={(message) => done({ kind: 'ok', message })} />
      )}
      {open === 'unpublish' && page && (
        <UnpublishDialog slug={slug} onClose={() => setOpen(null)} onDone={(feedback) => done(feedback, true)} />
      )}
      {open === 'discard-page' && (
        <CopyDialog
          version="live"
          scope={{ kind: 'page', slug }}
          label={label}
          onClose={() => setOpen(null)}
          onCopied={(feedback) => done(feedback, true)}
        />
      )}
      {open === 'discard-section' && section && (
        <CopyDialog
          version="live"
          scope={{ kind: 'section', blockId: section.id }}
          label={`the ${section.label} section`}
          onClose={() => setOpen(null)}
          onCopied={(feedback) => done(feedback, true)}
        />
      )}
    </div>
  )
}

/**
 * Unpublishing in one step: the page becomes a draft, which every publish
 * from now on leaves out, and comes off the site now, as a version of its own.
 */
function UnpublishDialog({
  slug,
  onClose,
  onDone,
}: {
  slug: string
  onClose: () => void
  onDone: (feedback: Feedback) => void
}) {
  const { plan, reloadPages, refreshPlan } = useAdmin()
  const [busy, setBusy] = useState<'now' | 'draft' | null>(null)
  const [error, setError] = useState<Feedback | null>(null)
  const label = pagePath(slug)

  async function unpublish(now: boolean) {
    setBusy(now ? 'now' : 'draft')
    setError(null)
    const made = await send(() => apiFetch(`/api/admin/pages/${slug}`, jsonInit('PATCH', { status: 'draft' })))
    if (!made.response?.ok) {
      setBusy(null)
      setError({ kind: 'err', message: made.body?.error?.message ?? 'The page is still published.' })
      return
    }
    await reloadPages()
    if (!now || !plan?.live) {
      setBusy(null)
      void refreshPlan()
      onDone({ kind: 'ok', message: `${label} is a draft. It leaves the site with the next publish, and every publish after leaves it out.` })
      return
    }
    const { response, body } = await send(() =>
      apiFetch('/api/admin/publish/pages', jsonInit('POST', { pages: [slug], live: plan.live!.version })),
    )
    setBusy(null)
    void refreshPlan()
    if (!response?.ok) {
      setError({
        kind: 'warn',
        message: `${label} is a draft now, but it couldn’t come off the site yet: ${body?.error?.message ?? 'the publish failed.'} It leaves with the next publish.`,
        details: problemLines(body?.error?.fields),
      })
      return
    }
    announcePublished()
    const version = (body?.data as { version?: number } | undefined)?.version
    onDone({ kind: 'ok', message: `${label} is off the site, as version ${version}. It stays here as a draft, and publishes leave it out until you publish it again.` })
  }

  return (
    <Dialog
      title={`Unpublish ${label}`}
      subtitle="It stays here, to edit and publish again later."
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={() => void unpublish(false)} disabled={busy !== null}>
            {busy === 'draft' ? 'Saving…' : 'Only make it a draft'}
          </button>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy !== null}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={() => void unpublish(true)} disabled={busy !== null}>
            {busy === 'now' ? 'Taking it off…' : 'Unpublish now'}
          </button>
        </>
      }
    >
      {error && (
        <Notice kind={error.kind} details={error.details}>
          {error.message}
        </Notice>
      )}
      <p className="m-0">
        <strong>Unpublish now</strong> makes {label} a draft and takes it off the site at once, as a new version. Nothing
        else that is waiting to be published goes with it.
      </p>
      <p className="m-0 muted">
        Either way it leaves every publish from here on, the next one included, until you set it back to published. Links to it
        on other pages stop working once it’s off.
      </p>
    </Dialog>
  )
}

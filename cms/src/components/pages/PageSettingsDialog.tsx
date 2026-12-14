'use client'

import { useState } from 'react'
import type { Locale } from '@norav/content-schema'
import { ROOT_SLUG, SLUG } from '@/lib/pages'
import { apiFetch, jsonInit, send } from '@/lib/api-client'
import { sameValue } from '@/lib/draft-diff'
import { pagePath, useAdmin, type PageSummary } from '../shell/admin-context'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { LocalePanel, LocaleSwitch } from '../ui/screen'
import { useConfirm } from '../ui/confirm'
import { TrashIcon } from '../ui/icons'
import { MediaField } from '../form/MediaField'
import { HistoryButton } from '../admin/HistoryDrawer'

type Listing = PageSummary['seo'][string]
type Seo = PageSummary['seo']

const SEO_PANEL_ID = 'page-seo-fields'

const STATUSES = [
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
]

/**
 * Everything about a page that is not its sections: its address, whether it is
 * published, and what a search engine shows for it.
 *
 * Deleting is here too, behind the drawer rather than a button in the list —
 * a page is a URL someone may already have followed, and removing one should
 * take opening its settings first.
 */
export function PageSettingsDialog({
  page,
  onClose,
  onSaved,
  onDeleted,
}: {
  page: PageSummary
  onClose: () => void
  onSaved: (slug: string) => void
  onDeleted: () => void
}) {
  const { locales, sourceLocale, reloadPages, refreshPlan } = useAdmin()
  const confirm = useConfirm()
  const [slug, setSlug] = useState(page.slug)
  const [status, setStatus] = useState(page.status)
  const [seo, setSeo] = useState<Seo>(page.seo ?? {})
  const [locale, setLocale] = useState<Locale>(sourceLocale)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isRoot = page.slug === ROOT_SLUG
  const slugValid = SLUG.test(slug)
  const listing: Listing = seo[locale] ?? {}
  const deleteBlocked = page.blocks > 0
  const menuLabel = `${page.menuItems} menu ${page.menuItems === 1 ? 'item' : 'items'}`
  const dirty = slug !== page.slug || status !== page.status || !sameValue(seo, page.seo ?? {})

  function setField(field: keyof Listing, value: string) {
    setSeo((prev) => ({ ...prev, [locale]: { ...prev[locale], [field]: value } }))
  }

  async function save() {
    setBusy(true)
    setError(null)
    const { response, body } = await send(() =>
      apiFetch(
        `/api/admin/pages/${page.slug}`,
        jsonInit('PATCH', {
          ...(slug !== page.slug ? { slug } : {}),
          ...(status !== page.status ? { status } : {}),
          seo,
        }),
      ),
    )
    setBusy(false)
    if (!response?.ok) {
      const fields: { path: string; message: string }[] = body?.error?.fields ?? []
      setError(fields.length > 0 ? fields.map((field) => field.message).join(' ') : (body?.error?.message ?? 'That did not work.'))
      return
    }
    await reloadPages()
    void refreshPlan()
    onSaved(String((body?.data?.page as { slug?: string } | undefined)?.slug ?? slug))
  }

  async function remove() {
    // Sections are refused outright — losing them should take a step of its
    // own. Menu items are not: the only sensible thing to do with a link to a
    // page being deleted is remove it, so the dialog offers to, and asks.
    const yes = await confirm({
      title: `Delete ${pagePath(page.slug)}?`,
      body:
        page.menuItems > 0
          ? `The ${menuLabel} that link${page.menuItems === 1 ? 's' : ''} to it ${page.menuItems === 1 ? 'goes' : 'go'} too. The page leaves the site with the next publish.`
          : 'It leaves the site with the next publish, and anyone following a link to it finds nothing there.',
      confirmLabel: 'Delete page',
      danger: true,
    })
    if (!yes) return

    setBusy(true)
    setError(null)
    const { response, body } = await send(() =>
      apiFetch(`/api/admin/pages/${page.slug}${page.menuItems > 0 ? '?unlink=1' : ''}`, { method: 'DELETE' }),
    )
    setBusy(false)
    if (!response?.ok) {
      setError(body?.error?.message ?? 'That did not work.')
      return
    }
    await reloadPages()
    void refreshPlan()
    onDeleted()
  }

  return (
    <Dialog
      drawer
      title="Page settings"
      subtitle={<span className="mono">{pagePath(page.slug)}</span>}
      onClose={onClose}
      dirty={dirty}
      footer={
        <>
          {!isRoot && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => void remove()}
              disabled={busy || deleteBlocked}
              title={deleteBlocked ? 'Move or delete its sections first' : undefined}
            >
              <TrashIcon />
              Delete
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={busy || !slugValid}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <div className="grid gap-6">
        {error && <Notice kind="err">{error}</Notice>}
        <div className="flex justify-end">
          <HistoryButton
            target={{ type: 'page', id: page.id }}
            label={`${pagePath(page.slug)}: its address, status and search listing`}
            current={{ slug, status, seo }}
            toForm={(data) => data as { slug: string; status: string; seo: Seo }}
            disabled={busy}
            onUse={(value) => {
              if (!isRoot) setSlug(value.slug)
              setStatus(value.status)
              setSeo(value.seo ?? {})
            }}
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="page-slug">
            Address
          </label>
          <div className="flex items-center gap-2">
            <span className="mono muted">/</span>
            <input
              id="page-slug"
              className="input input-mono"
              value={isRoot ? '' : slug}
              placeholder={isRoot ? '(the front page)' : undefined}
              onChange={(event) => setSlug(event.target.value)}
              disabled={isRoot || busy}
              spellCheck={false}
            />
          </div>
          <p className={!isRoot && slug && !slugValid ? 'field-error' : 'field-help'}>
            {isRoot
              ? 'This page is the site’s front door and keeps its address.'
              : slug && !slugValid
                ? 'Lowercase words, separated by - and /.'
                : slug !== page.slug
                  ? `Moves to /${slug}. Menu links follow it.`
                  : 'Changing it moves the page; menu links follow.'}
          </p>
        </div>

        <div className="field">
          <span className="field-label" id="page-status">
            Status
          </span>
          <div className="segmented" role="radiogroup" aria-labelledby="page-status">
            {STATUSES.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-selected={status === option.value}
                aria-checked={status === option.value}
                onClick={() => setStatus(option.value)}
                disabled={busy}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="field-help">Only published pages are on the site after the next publish.</p>
        </div>

        <fieldset className="subgroup">
          <legend>Search and sharing</legend>
          <div className="flex items-center justify-between gap-3">
            <p className="field-help">What a search result and a link preview show, per language.</p>
            <LocaleSwitch locales={locales} locale={locale} panelId={SEO_PANEL_ID} onChange={setLocale} />
          </div>
          <LocalePanel id={SEO_PANEL_ID} locale={locale} className="grid gap-[18px]">
          <div className="field">
            <label className="field-label" htmlFor="seo-title">
              Title
            </label>
            <input
              id="seo-title"
              className="input"
              placeholder="The first section’s own title if left empty"
              value={listing.title ?? ''}
              onChange={(event) => setField('title', event.target.value)}
              disabled={busy}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="seo-description">
              Description
            </label>
            <textarea
              id="seo-description"
              className="input"
              rows={3}
              value={listing.description ?? ''}
              onChange={(event) => setField('description', event.target.value)}
              disabled={busy}
            />
          </div>
          <MediaField
            id={`share-image-${locale}`}
            label="Share image"
            help="A PNG or JPEG, 1200 × 630. Empty uses the site’s card."
            value={listing.ogImage ?? ''}
            disabled={busy}
            onChange={(value) => setField('ogImage', value)}
          />
          {listing.ogImage && (
            <div className="field">
              <label className="field-label" htmlFor="seo-image-alt">
                What the image shows
              </label>
              <input
                id="seo-image-alt"
                className="input"
                placeholder="The title above if left empty"
                maxLength={200}
                value={listing.ogImageAlt ?? ''}
                onChange={(event) => setField('ogImageAlt', event.target.value)}
                disabled={busy}
              />
            </div>
          )}
          </LocalePanel>
        </fieldset>

        {!isRoot && deleteBlocked && (
          <p className="field-help">
            Holds {page.blocks} {page.blocks === 1 ? 'section' : 'sections'}. Move or delete them before deleting the
            page.
          </p>
        )}
        {!isRoot && !deleteBlocked && page.menuItems > 0 && (
          <p className="field-help">
            Linked from {menuLabel}. Deleting the page removes {page.menuItems === 1 ? 'it' : 'them'} from the menu too.
          </p>
        )}
      </div>
    </Dialog>
  )
}

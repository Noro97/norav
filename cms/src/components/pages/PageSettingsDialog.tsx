'use client'

import { useState } from 'react'
import { LOCALES, type Locale } from '@norav/content-schema'
import { ROOT_SLUG, SLUG } from '@/lib/pages'
import { apiFetch, jsonInit, send } from '@/lib/api-client'
import { sameValue } from '@/lib/draft-diff'
import { pagePath, useAdmin, type PageSummary } from '../shell/admin-context'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { LocalePanel, LocaleSwitch } from '../ui/screen'
import { useConfirm } from '../ui/confirm'
import { TrashIcon } from '../ui/icons'
import { HistoryButton } from '../admin/HistoryDrawer'
import { ReviewBar } from '../translations/ReviewBar'
import { useSideBySide } from '../translations/side-by-side'
import { useReview } from '../translations/use-review'
import { ListingFields, type Listing, type ListingWords } from './ListingFields'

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
  initialLocale,
  onClose,
  onSaved,
  onDeleted,
}: {
  page: PageSummary
  /** The listing's language to open on: the Translations screen asks for one. */
  initialLocale?: Locale
  onClose: () => void
  onSaved: (slug: string) => void
  onDeleted: () => void
}) {
  const { locales, sourceLocale, reloadPages, refreshPlan } = useAdmin()
  const confirm = useConfirm()
  const [slug, setSlug] = useState(page.slug)
  const [status, setStatus] = useState(page.status)
  const [seo, setSeo] = useState<Seo>(page.seo ?? {})
  const [locale, setLocale] = useState<Locale>(initialLocale ?? sourceLocale)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Per language, the listing's fields holding text copied from the source: saved as behind it.
  const [copied, setCopied] = useState<Partial<Record<Locale, ListingWords[]>>>({})
  const [sideBySide, setSideBySide] = useSideBySide()
  const translating = locale !== sourceLocale
  // Read for the translation even while the source is on screen: its tab marks one behind.
  const reviewLocale = translating ? locale : (locales.find((code) => code !== sourceLocale) ?? sourceLocale)
  const review = useReview({ type: 'seo', id: page.id }, reviewLocale, sourceLocale, JSON.stringify(page.seo ?? {}))

  const isRoot = page.slug === ROOT_SLUG
  const slugValid = SLUG.test(slug)
  const listing: Listing = seo[locale] ?? {}
  const deleteBlocked = page.blocks > 0
  const menuLabel = `${page.menuItems} menu ${page.menuItems === 1 ? 'item' : 'items'}`
  const dirty = slug !== page.slug || status !== page.status || !sameValue(seo, page.seo ?? {})

  function setField(field: keyof Listing, value: string) {
    setSeo((prev) => ({ ...prev, [locale]: { ...prev[locale], [field]: value } }))
    setCopied((marks) => ({ ...marks, [locale]: (marks[locale] ?? []).filter((mark) => mark !== field) }))
  }

  function copyField(field: ListingWords) {
    setSeo((prev) => ({ ...prev, [locale]: { ...prev[locale], [field]: prev[sourceLocale]?.[field] ?? '' } }))
    setCopied((marks) => ({ ...marks, [locale]: [...(marks[locale] ?? []).filter((mark) => mark !== field), field] }))
  }

  /** Sends the form; the page's address after, or null when it was refused. */
  async function persist(): Promise<string | null> {
    setBusy(true)
    setError(null)
    const seoCopied = LOCALES.filter((code) => code !== sourceLocale && (copied[code]?.length ?? 0) > 0)
    const { response, body } = await send(() =>
      apiFetch(
        `/api/admin/pages/${page.slug}`,
        jsonInit('PATCH', {
          ...(slug !== page.slug ? { slug } : {}),
          ...(status !== page.status ? { status } : {}),
          seo,
          ...(seoCopied.length > 0 ? { seoCopied } : {}),
        }),
      ),
    )
    setBusy(false)
    if (!response?.ok) {
      const fields: { path: string; message: string }[] = body?.error?.fields ?? []
      setError(fields.length > 0 ? fields.map((field) => field.message).join(' ') : (body?.error?.message ?? 'That did not work.'))
      return null
    }
    await reloadPages()
    void refreshPlan()
    return String((body?.data?.page as { slug?: string } | undefined)?.slug ?? slug)
  }

  async function save() {
    const saved = await persist()
    if (saved !== null) onSaved(saved)
  }

  /** Before marking reviewed: the listing as typed, saved where the dialog stays open. A new address waits for Save. */
  async function saveForReview(): Promise<boolean> {
    if (!dirty) return true
    if (slug !== page.slug) return false
    return (await persist()) !== null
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
      wide={translating && sideBySide}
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
            <LocaleSwitch
              locales={locales}
              locale={locale}
              panelId={SEO_PANEL_ID}
              stale={(code) => code === reviewLocale && review.review?.cell.state === 'stale'}
              onChange={setLocale}
            />
          </div>
          <LocalePanel id={SEO_PANEL_ID} locale={locale} className="grid gap-[18px]">
            {translating && (
              <ReviewBar
                state={review}
                locale={locale}
                sourceLocale={sourceLocale}
                sideBySide={sideBySide}
                onSideBySide={setSideBySide}
                busy={busy}
                flush={saveForReview}
                onReviewed={() => {
                  setCopied((marks) => ({ ...marks, [locale]: [] }))
                  void refreshPlan()
                }}
              />
            )}
            <ListingFields
              locale={locale}
              sourceLocale={sourceLocale}
              listing={listing}
              source={seo[sourceLocale] ?? {}}
              base={review.review?.cell.state === 'stale' ? ((review.review.base as Listing | null) ?? null) : null}
              sideBySide={sideBySide}
              copied={copied[locale] ?? []}
              busy={busy}
              onField={setField}
              onCopy={copyField}
            />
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

'use client'

import { useState } from 'react'
import { SOURCE_LOCALE, inLocale, LOCALES, type Locale } from '@norav/content-schema'
import { isFixedPage, ROOT_SLUG, SLUG } from '@/lib/pages'
import { shownText } from '@/lib/serp'
import { apiFetch, jsonInit, send } from '@/lib/api-client'
import { sameValue } from '@/lib/draft-diff'
import { pagePath, useAdmin, type PageSummary } from '../shell/admin-context'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { LocalePanel, LocaleSwitch } from '../ui/screen'
import { useConfirm } from '../ui/confirm'
import { CopyIcon, TrashIcon } from '../ui/icons'
import { HistoryButton } from '../admin/HistoryDrawer'
import { ReviewBar } from '../translations/ReviewBar'
import { useSideBySide } from '../translations/side-by-side'
import { useReview } from '../translations/use-review'
import { ListingFields, type Listing, type ListingWords } from './ListingFields'
import { ListingPreview } from './ListingPreview'
import { SearchEngineFields, type SearchEngineSettings } from './SearchEngineFields'
import { useSiteListing } from './use-site-listing'

type Seo = PageSummary['seo']

/** The page's first shown section's title and description, per language. */
export type SectionWords = Partial<Record<string, { title?: string; description?: string }>>

const SEO_PANEL_ID = 'page-seo-fields'

const STATUSES = [
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
]

/** What the address field says under itself for `slug`, typed over the page's `saved` one. */
function addressHelp(saved: string, slug: string): string {
  if (saved === ROOT_SLUG) return 'This page is the site’s front door and keeps its address.'
  if (isFixedPage(saved)) return 'Every page ends with this one, so it keeps its name.'
  if (slug && !SLUG.test(slug)) return 'Lowercase words, separated by - and /.'
  if (slug !== saved) return `Moves to /${slug}. Menu links, redirects and canonical addresses follow it.`
  return 'Changing it moves the page; menu links follow.'
}

/**
 * Everything about a page that is not its sections: its address, whether it is
 * published, and what a search engine shows for it.
 *
 * Moving to the Trash is here too, behind the drawer rather than a button in
 * the list — a page is a URL someone may already have followed, and removing
 * one should take opening its settings first.
 */
export function PageSettingsDialog({
  page,
  firstSection = {},
  initialLocale,
  onClose,
  onSaved,
  onDeleted,
  onDuplicate,
}: {
  page: PageSummary
  /** What the site's listing falls back to when a field is empty. */
  firstSection?: SectionWords
  /** The listing's language to open on: the Translations screen asks for one. */
  initialLocale?: Locale
  onClose: () => void
  onSaved: (slug: string) => void
  onDeleted: () => void
  onDuplicate?: () => void
}) {
  const { locales, sourceLocale, reloadPages, refreshPlan } = useAdmin()
  const confirm = useConfirm()
  const [slug, setSlug] = useState(page.slug)
  const [status, setStatus] = useState(page.status)
  const [seo, setSeo] = useState<Seo>(page.seo ?? {})
  const savedSearch: SearchEngineSettings = { canonical: page.canonical ?? '', noindex: page.noindex ?? false, inSitemap: page.inSitemap ?? true }
  const [search, setSearch] = useState<SearchEngineSettings>(savedSearch)
  const [redirectOld, setRedirectOld] = useState(true)
  const site = useSiteListing()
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
  const isFixed = isFixedPage(page.slug)
  const slugValid = SLUG.test(slug)
  const listing: Listing = seo[locale] ?? {}
  const menuLabel = `${page.menuItems} menu ${page.menuItems === 1 ? 'item' : 'items'}`
  const searchChanged = !sameValue(search, savedSearch)
  const seoChanged = !sameValue(seo, page.seo ?? {})
  const dirty = slug !== page.slug || status !== page.status || seoChanged || searchChanged
  const moving = !isFixed && slugValid && slug !== page.slug
  // As the site reads it: this language's listing, else the English one, field by field the first section's, then the site's.
  const written: Listing = seo[locale] ?? seo[SOURCE_LOCALE] ?? {}
  const section = firstSection[locale] ?? firstSection[SOURCE_LOCALE] ?? {}
  const sectionTitle = section.title || firstSection[SOURCE_LOCALE]?.title
  const sectionDescription = section.description || firstSection[SOURCE_LOCALE]?.description
  const shownTitle = shownText(written.title, { section: sectionTitle, site: site?.title })
  const shownDescription = shownText(written.description, { section: sectionDescription, site: site?.description })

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
          ...(slug !== page.slug ? { slug, redirectOld: page.status === 'published' && redirectOld } : {}),
          ...(status !== page.status ? { status } : {}),
          ...(seoChanged || seoCopied.length > 0 ? { seo } : {}),
          ...(search.canonical !== savedSearch.canonical ? { canonical: search.canonical } : {}),
          ...(search.noindex !== savedSearch.noindex ? { noindex: search.noindex } : {}),
          ...(search.inSitemap !== savedSearch.inSitemap ? { inSitemap: search.inSitemap } : {}),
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
    // The Trash keeps the page with its sections, so this asks once and says
    // what goes with it. Deleting it for good happens there, with its guards.
    const sections = page.blocks === 1 ? 'Its section goes with it' : page.blocks > 1 ? `Its ${page.blocks} sections go with it` : ''
    const menu = page.menuItems > 0 ? `The ${menuLabel} that link${page.menuItems === 1 ? 's' : ''} to it stay${page.menuItems === 1 ? 's' : ''}, and the site leaves ${page.menuItems === 1 ? 'it' : 'them'} out until the page comes back.` : ''
    const yes = await confirm({
      title: `Move ${pagePath(page.slug)} to the Trash?`,
      body: [
        sections && `${sections}.`,
        'It leaves the site with the next publish, and the Trash can bring it back.',
        menu,
      ]
        .filter(Boolean)
        .join(' '),
      confirmLabel: 'Move to Trash',
      danger: true,
    })
    if (!yes) return

    setBusy(true)
    setError(null)
    const { response, body } = await send(() => apiFetch(`/api/admin/pages/${page.slug}`, { method: 'DELETE' }))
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
          {!isFixed && (
            <button type="button" className="btn btn-danger" onClick={() => void remove()} disabled={busy}>
              <TrashIcon />
              Move to Trash
            </button>
          )}
          {onDuplicate && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={onDuplicate}
              disabled={busy || dirty}
              title={dirty ? 'Save or cancel your changes first' : undefined}
            >
              <CopyIcon />
              Duplicate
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
            current={{ slug, status, seo, ...search }}
            toForm={(data) => data as { slug: string; status: string; seo: Seo } & Partial<SearchEngineSettings>}
            disabled={busy}
            onUse={(value) => {
              if (!isFixed) {
                setSlug(value.slug)
                setStatus(value.status)
              }
              setSeo(value.seo ?? {})
              setSearch({
                canonical: value.canonical ?? '',
                noindex: value.noindex ?? false,
                inSitemap: value.inSitemap ?? true,
              })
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
              disabled={isFixed || busy}
              spellCheck={false}
            />
          </div>
          <p className={!isFixed && slug && !slugValid ? 'field-error' : 'field-help'}>
            {addressHelp(page.slug, slug)}
          </p>
          {moving && page.status === 'published' && (
            <label className="switch">
              <input
                type="checkbox"
                role="switch"
                checked={redirectOld}
                onChange={(event) => setRedirectOld(event.target.checked)}
                disabled={busy}
              />
              Send {pagePath(page.slug)} on to /{slug}
            </label>
          )}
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
                disabled={busy || (isFixed && option.value !== 'published')}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="field-help">
            {isFixed
              ? 'The site can’t do without this page, so it stays published.'
              : 'Only published pages are on the site after the next publish.'}
          </p>
        </div>

        <fieldset className="subgroup">
          <legend>Search and sharing</legend>
          <div className="flex items-center justify-between gap-3">
            <p className="field-help">What a search result and a link preview show, per language.</p>
            {/* The switch scrolls when it runs out of room, so flex would squeeze it: it keeps its width. */}
            <div className="shrink-0">
              <LocaleSwitch
                locales={locales}
                locale={locale}
                panelId={SEO_PANEL_ID}
                stale={(code) => code === reviewLocale && review.review?.cell.state === 'stale'}
                onChange={setLocale}
              />
            </div>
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
            <ListingPreview
              path={inLocale(pagePath(moving ? slug : page.slug), locale)}
              title={shownTitle}
              description={shownDescription}
              image={written.ogImage}
              imageAlt={written.ogImageAlt}
              drawnCard={locale !== SOURCE_LOCALE || page.slug !== ROOT_SLUG}
              noindex={search.noindex}
            />
          </LocalePanel>
        </fieldset>

        <SearchEngineFields value={search} ownPath={pagePath(page.slug)} busy={busy} onChange={setSearch} />
      </div>
    </Dialog>
  )
}

'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { pickLocalized, setAtPath, type Locale } from '@norav/content-schema'
import { HOME_VIEW } from '@/lib/admin-route'
import { ROOT_SLUG } from '@/lib/pages'
import { buildDrafts, toFormErrors, type Draft, type EditorBlock } from '@/lib/page-drafts'
import { problemLines } from '@/lib/form-errors'
import { dateTime } from '@/lib/format'
import { pagePath, useAdmin, useUnsaved } from '../shell/admin-context'
import { FeedbackNotice, Notice, PreviewButton, SaveState, type Feedback } from '../ui/feedback'
import { LocaleSwitch, ScreenBar, ScreenHead, Skeleton, useSaveShortcut } from '../ui/screen'
import { ChevronLeftIcon, HistoryIcon, PlusIcon, SettingsIcon } from '../ui/icons'
import { BlockForm, type FieldSource } from '../form/BlockForm'
import { PageTree } from './PageTree'
import { SectionActions } from './SectionActions'
import { AddSectionDialog } from './AddSectionDialog'
import { NewPageDialog } from './NewPageDialog'
import { PageSettingsDialog } from './PageSettingsDialog'
import { BlockHistoryDialog } from './BlockHistoryDialog'

export type Pane = 'list' | 'editor'
type Busy = 'save' | 'add' | 'remove' | 'move'
type Open = 'add' | 'settings' | 'history' | 'new-page' | null

const RELOAD_LOSES_EDITS = 'This reloads the page’s sections, and the unsaved edits in them are lost. Go on?'

export function PageEditor({ slug, pane, onPane }: { slug: string; pane: Pane; onPane: (pane: Pane) => void }) {
  const { definitions, locales, sourceLocale, pages, go, reloadPages, refreshPlan } = useAdmin()
  const definitionsByType = useMemo(() => new Map(definitions.map((d) => [d.type, d])), [definitions])

  const [blocks, setBlocks] = useState<EditorBlock[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [dirty, setDirty] = useState<Record<string, boolean>>({})
  const [selectedId, setSelectedId] = useState('')
  const [locale, setLocale] = useState<Locale>(sourceLocale)
  const [busy, setBusy] = useState<Busy | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [open, setOpen] = useState<Open>(null)

  const page = pages.find((candidate) => candidate.slug === slug)
  const hasUnsaved = Object.values(dirty).some(Boolean)
  useUnsaved(hasUnsaved)

  /** Structural changes touch several rows, so the page is read again afterwards. */
  const load = useCallback(
    async (selectId?: string) => {
      const response = await fetch(`/api/admin/pages/${slug}`).catch(() => null)
      if (!response?.ok) {
        setLoadError(response?.status === 404 ? 'There is no page at this address.' : 'This page did not load.')
        setBlocks((current) => current ?? [])
        return
      }
      const body = await response.json()
      const next = body.data.blocks as EditorBlock[]
      setLoadError(null)
      setBlocks(next)
      setDrafts(buildDrafts(next, definitionsByType, locales, sourceLocale))
      setDirty({})
      setSelectedId((current) => selectId ?? (next.some((b) => b.id === current) ? current : (next[0]?.id ?? '')))
    },
    [slug, definitionsByType, locales, sourceLocale],
  )

  useEffect(() => {
    void load()
  }, [load])

  const selected = blocks?.find((block) => block.id === selectedId)
  const draft = selectedId ? drafts[selectedId] : undefined
  const definition = selected ? definitionsByType.get(selected.type) : undefined
  const selectedDirty = Boolean(selected && dirty[selected.id])

  // A singleton already on the page cannot be added twice.
  const available = useMemo(() => {
    const present = new Set((blocks ?? []).map((block) => block.type))
    return definitions.filter((d) => !d.singleton || !present.has(d.type))
  }, [definitions, blocks])

  function select(id: string) {
    setSelectedId(id)
    setFieldErrors({})
    setFeedback(null)
    onPane('editor')
  }

  function edit(update: (draft: Draft) => Draft) {
    if (!selectedId) return
    setDrafts((all) => {
      const existing = all[selectedId]
      return existing ? { ...all, [selectedId]: update(existing) } : all
    })
    setDirty((all) => ({ ...all, [selectedId]: true }))
  }

  function handleChange(source: FieldSource, path: string, value: unknown) {
    edit((existing) =>
      source === 'settings'
        ? { ...existing, settings: setAtPath(existing.settings, path, value) }
        : { ...existing, content: { ...existing.content, [locale]: setAtPath(existing.content[locale] ?? {}, path, value) } },
    )
  }

  async function structural(
    action: Exclude<Busy, 'save'>,
    request: () => Promise<Response>,
    done: string,
    selectAfter?: (body: unknown) => string | undefined,
  ) {
    if (hasUnsaved && !window.confirm(RELOAD_LOSES_EDITS)) return false
    setBusy(action)
    setFeedback(null)
    const response = await request().catch(() => null)
    const body = await response?.json().catch(() => null)
    setBusy(null)
    if (!response?.ok) {
      setFeedback({ kind: 'err', message: body?.error?.message ?? 'That did not work.' })
      return false
    }
    await load(selectAfter?.(body))
    setFeedback({ kind: 'ok', message: done })
    void reloadPages()
    void refreshPlan()
    return true
  }

  function move(id: string, delta: number) {
    if (!blocks) return
    const index = blocks.findIndex((block) => block.id === id)
    const target = index + delta
    if (index === -1 || target < 0 || target >= blocks.length) return
    const order = blocks.map((block) => block.id)
    const [moved] = order.splice(index, 1)
    if (moved) order.splice(target, 0, moved)
    void structural(
      'move',
      () =>
        fetch('/api/admin/blocks/reorder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pageSlug: slug, order }),
        }),
      `Moved ${delta < 0 ? 'up' : 'down'}. Publish to put the new order live.`,
    )
  }

  function remove(id: string) {
    const label = definitionsByType.get(blocks?.find((block) => block.id === id)?.type ?? '')?.label ?? 'this section'
    if (!window.confirm(`Remove “${label}” from ${pagePath(slug)}?`)) return
    void structural('remove', () => fetch(`/api/admin/blocks/${id}`, { method: 'DELETE' }), `Removed “${label}”.`)
  }

  function add(type: string) {
    setOpen(null)
    const label = definitionsByType.get(type)?.label ?? type
    void structural(
      'add',
      () =>
        fetch('/api/admin/blocks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pageSlug: slug, type, afterId: selectedId || null }),
        }),
      `Added “${label}”. Fill it in and save.`,
      (body) => (body as { data?: { id?: string } })?.data?.id,
    ).then((ok) => ok && onPane('editor'))
  }

  /** Moves a section to another page. It lands at the end of that one. */
  function moveToPage(id: string, target: string) {
    const block = blocks?.find((candidate) => candidate.id === id)
    if (!block) return
    void structural(
      'move',
      () =>
        fetch(`/api/admin/blocks/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ version: block.version, pageSlug: target }),
        }),
      `Moved to the end of ${pagePath(target)}.`,
    )
  }

  const save = useCallback(async () => {
    if (!selected || !draft || busy) return
    setBusy('save')
    setFeedback(null)
    setFieldErrors({})

    // A translation stores only what a translator owns. Numbers, URLs and
    // product names stay on the source locale, so changing one there updates
    // every language instead of leaving copies behind to drift.
    const payload =
      locale === sourceLocale || !definition ? draft.content[locale] : pickLocalized(definition.form, draft.content[locale])

    const response = await fetch(`/api/admin/blocks/${selected.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        version: draft.version,
        isVisible: draft.isVisible,
        settings: draft.settings,
        translations: [{ locale, content: payload }],
      }),
    }).catch(() => null)
    const body = await response?.json().catch(() => null)
    setBusy(null)

    if (!response?.ok) {
      setFieldErrors(toFormErrors(body?.error?.fields, locale, 'settings'))
      setFeedback({
        kind: 'err',
        message: body?.error?.message ?? 'Save failed.',
        details: problemLines(body?.error?.fields),
      })
      return
    }

    setDrafts((all) => {
      const existing = all[selected.id]
      return existing ? { ...all, [selected.id]: { ...existing, version: body.data.version } } : all
    })
    setDirty((all) => ({ ...all, [selected.id]: false }))
    setFeedback({ kind: 'ok', message: `Saved in ${locale.toUpperCase()}. It goes live with the next publish.` })
    void reloadPages()
    void refreshPlan()
  }, [selected, draft, busy, locale, sourceLocale, definition, reloadPages, refreshPlan])

  useSaveShortcut(() => void save(), selectedDirty && busy === null)

  async function createPage(next: string): Promise<string | null> {
    const response = await fetch('/api/admin/pages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: next }),
    }).catch(() => null)
    const body = await response?.json().catch(() => null)
    if (!response?.ok) return body?.error?.message ?? 'That did not work.'
    await reloadPages()
    void refreshPlan()
    setOpen(null)
    go({ kind: 'page', slug: next })
    return null
  }

  const pageName = slug === ROOT_SLUG ? 'Home' : slug
  const index = blocks && selected ? blocks.indexOf(selected) : -1

  let body
  if (!blocks) {
    body = <Skeleton lines={3} />
  } else if (loadError) {
    body = (
      <div className="empty">
        <h2>{loadError}</h2>
        <p>It may have been renamed or deleted. The list beside this shows the pages that exist.</p>
        <button type="button" className="btn btn-outline" onClick={() => go(HOME_VIEW)}>
          Open the front page
        </button>
      </div>
    )
  } else if (!selected || !definition || !draft) {
    body = (
      <>
        <ScreenHead title={pageName} lede={<span className="mono">{pagePath(slug)}</span>} />
        <FeedbackNotice feedback={feedback} />
        <div className="empty">
          <h2>{blocks.length === 0 ? 'Nothing on this page yet' : 'Pick a section'}</h2>
          <p>
            {blocks.length === 0
              ? 'Add its first section, or move one here from another page.'
              : 'Choose one from the list to edit it.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => setOpen('add')} disabled={busy !== null}>
              <PlusIcon />
              Add a section
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setOpen('settings')} disabled={!page}>
              <SettingsIcon />
              Page settings
            </button>
          </div>
        </div>
      </>
    )
  } else {
    body = (
      <>
        <ScreenHead
          title={definition.label}
          lede={definition.description}
          aside={
            <SectionActions
              index={index}
              total={blocks.length}
              slug={slug}
              disabled={busy !== null}
              onMove={(delta) => move(selected.id, delta)}
              onMoveToPage={(target) => moveToPage(selected.id, target)}
              onRemove={() => remove(selected.id)}
            />
          }
          meta={
            <>
              <LocaleSwitch
                locales={locales}
                locale={locale}
                stale={(code) => selected.translations[code]?.status === 'stale'}
                onChange={(next) => {
                  setLocale(next)
                  setFieldErrors({})
                }}
              />
              <label className="switch">
                <input
                  type="checkbox"
                  role="switch"
                  checked={draft.isVisible}
                  onChange={(event) => edit((existing) => ({ ...existing, isVisible: event.target.checked }))}
                />
                Shown on the page
              </label>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setOpen('history')}
                disabled={busy !== null}
              >
                <HistoryIcon />
                Earlier versions
              </button>
            </>
          }
        />

        <FeedbackNotice feedback={feedback} />
        {locale !== sourceLocale && !selected.translations[locale] && (
          <Notice kind="warn">
            No {locale.toUpperCase()} text yet. The fields start from {sourceLocale.toUpperCase()}; saving makes them
            the {locale.toUpperCase()} version.
          </Notice>
        )}

        <BlockForm
          fields={definition.form}
          content={draft.content[locale] ?? {}}
          settings={draft.settings}
          errors={fieldErrors}
          disabled={busy !== null}
          locale={locale}
          sourceLocale={sourceLocale}
          onChange={handleChange}
          onOpenCollection={(key) => go({ kind: 'collection', key })}
        />
      </>
    )
  }

  return (
    <div className="pages-layout" data-pane={pane}>
      <PageTree
        slug={slug}
        blocks={blocks}
        drafts={drafts}
        dirty={dirty}
        selectedId={selectedId}
        definitionsByType={definitionsByType}
        busy={busy !== null}
        onSelect={select}
        onAddSection={() => setOpen('add')}
        onNewPage={() => setOpen('new-page')}
        onSettings={() => setOpen('settings')}
      />

      <div className="editor-pane min-w-0">
        <ScreenBar
          crumbs={['Pages', pageName, ...(definition ? [definition.label] : [])]}
          lead={
            <button type="button" className="icon-btn mobile-back" aria-label="Back to the sections" onClick={() => onPane('list')}>
              <ChevronLeftIcon size={18} />
            </button>
          }
        >
          {selected && (
            <>
              <SaveState dirty={selectedDirty} saving={busy === 'save'} />
              <PreviewButton slug={slug} disabled={busy !== null} />
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void save()}
                disabled={busy !== null || !selectedDirty}
                title="Save (Ctrl/⌘ S)"
              >
                {busy === 'save' ? 'Saving…' : 'Save'}
              </button>
            </>
          )}
        </ScreenBar>
        <div className="screen">{body}</div>
      </div>

      {open === 'add' && (
        <AddSectionDialog
          available={available}
          after={definition?.label}
          onAdd={add}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'new-page' && <NewPageDialog onCreate={createPage} onClose={() => setOpen(null)} />}
      {open === 'settings' && page && (
        <PageSettingsDialog
          page={page}
          onClose={() => setOpen(null)}
          onSaved={(next) => {
            setOpen(null)
            if (next !== slug) go({ kind: 'page', slug: next })
          }}
          onDeleted={() => {
            setOpen(null)
            go(HOME_VIEW)
          }}
        />
      )}
      {open === 'history' && selected && draft && definition && (
        <BlockHistoryDialog
          blockId={selected.id}
          label={definition.label}
          locale={locale}
          sourceLocale={sourceLocale}
          source={draft.content[sourceLocale] ?? {}}
          current={draft.content[locale] ?? {}}
          onClose={() => setOpen(null)}
          onUse={(content, replacedAt) => {
            setOpen(null)
            edit((existing) => ({ ...existing, content: { ...existing.content, [locale]: content } }))
            setFieldErrors({})
            setFeedback({
              kind: 'warn',
              message: `The form holds the text from before ${dateTime(replacedAt)}. Save to keep it.`,
            })
          }}
        />
      )}
    </div>
  )
}

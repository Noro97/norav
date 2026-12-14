'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAtPath, setAtPath, type Locale } from '@norav/content-schema'
import { HOME_VIEW } from '@/lib/admin-route'
import { ROOT_SLUG } from '@/lib/pages'
import { apiFetch, isStaleVersion, jsonInit, send, type ApiBody } from '@/lib/api-client'
import {
  anchorProblem,
  blockPatch,
  buildDrafts,
  editDraft,
  emptyWork,
  isDirty,
  languageList,
  markSaved,
  mergeReloaded,
  neighbourOf,
  replaceDraft,
  toFormErrors,
  withSavedTranslations,
  withoutKey,
  type Draft,
  type EditorBlock,
  type Work,
} from '@/lib/page-drafts'
import {
  fieldLabel,
  leafDifferences,
  otherLocalesWithDifferences,
  refusal,
  reloaded,
  type HeldConflict,
} from '@/lib/draft-diff'
import { blockIssues, problemLines } from '@/lib/form-errors'
import { dateTime } from '@/lib/format'
import { pagePath, useAdmin, useUnsaved } from '../shell/admin-context'
import { FeedbackNotice, Notice, PreviewButton, SaveState, type Feedback } from '../ui/feedback'
import { LocalePanel, LocaleSwitch, ScreenBar, ScreenHead, Skeleton, useSaveShortcut } from '../ui/screen'
import { ChevronLeftIcon, HistoryIcon, PlusIcon, SettingsIcon } from '../ui/icons'
import { useConfirm } from '../ui/confirm'
import { useToast } from '../ui/toast'
import { focusBack, focusIsLost, mainRegion } from '../ui/focus'
import { BlockForm, Panel, type FieldSource } from '../form/BlockForm'
import { FieldShell, noteId } from '../form/FieldShell'
import { IssueNotice } from '../form/IssueNotice'
import { forgetAnchors } from '../form/LinkTargetPicker'
import { ConflictNotice, ConflictPanel, type ConflictLine } from '../form/ConflictPanel'
import { PageTree } from './PageTree'
import { SectionActions } from './SectionActions'
import { AddSectionDialog } from './AddSectionDialog'
import { NewPageDialog } from './NewPageDialog'
import { PageSettingsDialog } from './PageSettingsDialog'
import { BlockHistoryDialog } from './BlockHistoryDialog'
import { HistoryButton } from '../admin/HistoryDrawer'
import { PageVersionMenu } from '../admin/PageVersionMenu'

export type Pane = 'list' | 'editor'
type Busy = 'save' | 'add' | 'remove' | 'move' | 'reload'
type Open = 'add' | 'settings' | 'history' | 'new-page' | null

/** A save refused for a stale version: waiting for a reload, or reloaded with the person's draft kept beside it. */
type Conflict = HeldConflict<Draft>

const PANEL_ID = 'section-fields'

export function PageEditor({ slug, pane, onPane }: { slug: string; pane: Pane; onPane: (pane: Pane) => void }) {
  const { definitions, locales, sourceLocale, pages, go, reloadPages, refreshPlan } = useAdmin()
  const confirm = useConfirm()
  const toast = useToast()
  // Undo reloads this page's editor, so it goes when the editor does: on
  // another page it would leave that page's list behind the server.
  const undoToast = useRef<number | null>(null)
  useEffect(() => {
    const { dismiss } = toast
    return () => {
      if (undoToast.current !== null) dismiss(undoToast.current)
    }
  }, [toast])
  const definitionsByType = useMemo(() => new Map(definitions.map((d) => [d.type, d])), [definitions])

  const [blocks, setBlocks] = useState<EditorBlock[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [work, setWork] = useState<Work<Draft>>(emptyWork)
  const [conflicts, setConflicts] = useState<Record<string, Conflict>>({})
  const [selectedId, setSelectedId] = useState('')
  const [locale, setLocale] = useState<Locale>(sourceLocale)
  const [busy, setBusy] = useState<Busy | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  /** The server's refusal of an anchor: taken on that page, or not a name it takes. */
  const [anchorRefusal, setAnchorRefusal] = useState<string | null>(null)
  const [open, setOpen] = useState<Open>(null)
  const [refocus, setRefocus] = useState<{ element: Element | null } | null>(null)

  const { drafts, dirty } = work
  const page = pages.find((candidate) => candidate.slug === slug)
  const hasUnsaved = Object.values(dirty).some(isDirty) || Object.values(conflicts).some((c) => c.kind === 'reloaded')
  useUnsaved(hasUnsaved)

  /**
   * Reads the page. Drafts with unsaved edits are kept as they are and every
   * other draft takes the server's text, so adding, removing or moving a
   * section never costs what is being typed in another.
   */
  const load = useCallback(
    async (selectId?: string) => {
      const response = await apiFetch(`/api/admin/pages/${slug}`).catch(() => null)
      if (!response?.ok) {
        setLoadError(response?.status === 404 ? 'There is no page at this address.' : 'This page did not load.')
        setBlocks((current) => current ?? [])
        return false
      }
      const body = await response.json()
      const next = body.data.blocks as EditorBlock[]
      setLoadError(null)
      setBlocks(next)
      setWork((current) => mergeReloaded(current, buildDrafts(next, definitionsByType, locales, sourceLocale)))
      setConflicts((current) => Object.fromEntries(Object.entries(current).filter(([id]) => next.some((b) => b.id === id))))
      setSelectedId((current) => {
        const wanted = selectId ?? current
        return next.some((b) => b.id === wanted) ? wanted : (next[0]?.id ?? '')
      })
      return true
    },
    [slug, definitionsByType, locales, sourceLocale],
  )

  useEffect(() => {
    void load()
  }, [load])

  // After a structural action the button that started it was disabled, which
  // drops focus to the page. Once the render has settled, put it back.
  useEffect(() => {
    if (!refocus) return
    if (focusIsLost()) focusBack(refocus.element, mainRegion)
    setRefocus(null)
  }, [refocus])

  const selected = blocks?.find((block) => block.id === selectedId)
  const draft = selectedId ? drafts[selectedId] : undefined
  const definition = selected ? definitionsByType.get(selected.type) : undefined
  const mark = selectedId ? dirty[selectedId] : undefined
  const selectedDirty = isDirty(mark)
  const conflict = selectedId ? conflicts[selectedId] : undefined

  // What publish would refuse, checked as the form changes, so it shows at the
  // field now and not first in the publish dialog.
  const localIssues = useMemo(
    () => (selected && draft ? blockIssues(selected.type, draft.content[locale] ?? {}, draft.settings) : {}),
    [selected, draft, locale],
  )
  const shownErrors = useMemo(() => ({ ...localIssues, ...fieldErrors }), [localIssues, fieldErrors])
  const anchorError =
    anchorRefusal ??
    (selected && draft
      ? anchorProblem(
          draft.anchorId ?? '',
          (blocks ?? []).filter((block) => block.id !== selected.id).map((block) => drafts[block.id]?.anchorId ?? block.anchor_id),
        )
      : null)

  // A singleton already on the page cannot be added twice.
  const available = useMemo(() => {
    const present = new Set((blocks ?? []).map((block) => block.type))
    return definitions.filter((d) => !d.singleton || !present.has(d.type))
  }, [definitions, blocks])

  function select(id: string) {
    setSelectedId(id)
    setFieldErrors({})
    setAnchorRefusal(null)
    setFeedback(null)
    onPane('editor')
  }

  function edit(part: Locale | 'own', update: (draft: Draft) => Draft) {
    if (!selectedId) return
    setWork((current) => editDraft(current, selectedId, part, update))
  }

  function handleChange(source: FieldSource, path: string, value: unknown) {
    if (source === 'settings') {
      edit('own', (existing) => ({ ...existing, settings: setAtPath(existing.settings, path, value) }))
      return
    }
    edit(locale, (existing) => ({
      ...existing,
      content: { ...existing.content, [locale]: setAtPath(existing.content[locale] ?? {}, path, value) },
    }))
  }

  /**
   * Runs a change to the page's structure, then reads the page again. Returns
   * the response body on success so a caller can offer to undo.
   */
  async function structural(
    action: Exclude<Busy, 'save' | 'reload'>,
    request: () => Promise<Response>,
    done: string | null,
    selectAfter?: (body: ApiBody | null) => string | undefined,
  ): Promise<ApiBody | null> {
    const element = document.activeElement
    setBusy(action)
    setFeedback(null)
    const { response, body } = await send(request)
    if (!response?.ok) {
      setBusy(null)
      setFeedback({ kind: 'err', message: body?.error?.message ?? 'That did not work. Nothing changed.' })
      setRefocus({ element })
      return null
    }
    await load(selectAfter?.(body))
    setBusy(null)
    if (done) setFeedback({ kind: 'ok', message: done })
    setRefocus({ element })
    void reloadPages()
    void refreshPlan()
    return body ?? {}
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
      () => apiFetch('/api/admin/blocks/reorder', jsonInit('POST', { pageSlug: slug, order })),
      `Moved ${delta < 0 ? 'up' : 'down'}. Publish to put the new order live.`,
      () => id,
    )
  }

  async function remove(id: string) {
    const label = labelOf(id)
    // Text held beside a reloaded version is unsaved too.
    const unsaved = isDirty(dirty[id]) || conflicts[id]?.kind === 'reloaded'
    const yes = await confirm({
      title: `Remove “${label}”?`,
      body: `It comes off ${pagePath(slug)} with the next publish.${unsaved ? ' Its unsaved edits go with it.' : ''}`,
      confirmLabel: 'Remove',
      danger: true,
    })
    if (!yes || !blocks) return
    const next = neighbourOf(
      blocks.map((block) => block.id),
      id,
    )
    void structural('remove', () => apiFetch(`/api/admin/blocks/${id}`, { method: 'DELETE' }), `Removed “${label}”.`, () => next)
  }

  function add(type: string) {
    setOpen(null)
    const label = definitionsByType.get(type)?.label ?? type
    // Where the dialog said it would go: after the section open in the
    // editor, or at the top when none is.
    const afterId = selected && definition ? selected.id : null
    void structural(
      'add',
      () =>
        apiFetch(
          '/api/admin/blocks',
          jsonInit('POST', { pageSlug: slug, type, ...(afterId ? { afterId } : { at: 'start' }) }),
        ),
      `Added “${label}”. Fill it in and save.`,
      (body) => body?.data?.id,
    ).then((body) => body && onPane('editor'))
  }

  /** Moves a section to the end of another page, its unsaved edits with it, and offers Undo. */
  async function moveToPage(id: string, target: string) {
    const held = drafts[id]
    const block = blocks?.find((candidate) => candidate.id === id)
    if (!held || !block || !blocks) return
    const label = labelOf(id)
    const unsaved = isDirty(dirty[id])
    // Text held beside a reloaded version isn't in the form, so the move can't carry it.
    const heldText = conflicts[id]?.kind === 'reloaded'
    const yes = await confirm({
      title: `Move “${label}” to ${pagePath(target)}?`,
      body: `It goes at the end of that page${unsaved ? ', with its unsaved edits saved' : ''}.${
        heldText ? ' The text you had not brought back is discarded.' : ''
      } Publish to put the move live.`,
      confirmLabel: 'Move',
    })
    if (!yes) return

    const order = blocks.map((candidate) => candidate.id)
    const form = definitionsByType.get(block.type)?.form
    const patch = unsaved ? blockPatch(held, dirty[id], form, sourceLocale, block.anchor_id) : { version: held.version }
    const next = neighbourOf(order, id)
    const body = await structural(
      'move',
      () => apiFetch(`/api/admin/blocks/${id}`, jsonInit('PATCH', { ...patch, pageSlug: target })),
      null,
      () => next,
    )
    const version = body?.data?.version
    if (typeof version !== 'number') return
    undoToast.current = toast.show({
      message: `Moved “${label}” to the end of ${pagePath(target)}.`,
      action: { label: 'Undo', run: () => undoMove(id, version, order, label) },
    })
  }

  /** Brings a moved section back, to the place it had. */
  async function undoMove(id: string, version: number, order: string[], label: string) {
    const back = await send(() => apiFetch(`/api/admin/blocks/${id}`, jsonInit('PATCH', { version, pageSlug: slug })))
    if (!back.response?.ok) {
      toast.show({
        kind: 'err',
        message: `“${label}” could not be moved back: ${back.body?.error?.message ?? 'the server did not answer'}. It is still on the other page.`,
      })
      return
    }
    const reordered = await send(() => apiFetch('/api/admin/blocks/reorder', jsonInit('POST', { pageSlug: slug, order })))
    if (!reordered.response?.ok) {
      toast.show({ kind: 'warn', message: `“${label}” is back, at the end of ${pagePath(slug)}. Move it up to where it was.` })
    }
    await load(id)
    void reloadPages()
    void refreshPlan()
  }

  function labelOf(id: string) {
    return definitionsByType.get(blocks?.find((block) => block.id === id)?.type ?? '')?.label ?? 'this section'
  }

  const save = useCallback(async () => {
    if (!selected || !draft || busy || !isDirty(mark)) return
    setBusy('save')
    setFeedback(null)
    setFieldErrors({})
    setAnchorRefusal(null)

    const patch = blockPatch(draft, mark, definition?.form, sourceLocale, selected.anchor_id)
    const { response, body } = await send(() => apiFetch(`/api/admin/blocks/${selected.id}`, jsonInit('PATCH', patch)))
    setBusy(null)

    if (isStaleVersion(response, body)) {
      setConflicts((all) => ({ ...all, [selected.id]: refusal(all[selected.id], draft) }))
      return
    }
    const anchorSent = 'anchorId' in patch
    if (response?.status === 409 && anchorSent) {
      // A conflict that isn't a stale version is the anchor: another section on the page has it.
      setAnchorRefusal(body?.error?.message ?? 'Another section on this page has that anchor.')
      setFeedback({ kind: 'err', message: 'Not saved: the anchor is taken. Your edits are still in the form.' })
      return
    }
    if (!response?.ok) {
      const refusedAnchor = body?.error?.fields?.find((field: { path: string }) => field.path === 'anchorId')
      if (refusedAnchor) setAnchorRefusal(refusedAnchor.message)
      setFieldErrors(toFormErrors(body?.error?.fields, locale, 'settings'))
      setFeedback({
        kind: 'err',
        message: body?.error?.message ?? 'Save failed. Your edits are still in the form.',
        details: problemLines(body?.error?.fields),
      })
      return
    }

    const version = Number(body?.data?.version)
    setWork((current) => markSaved(current, selected.id, (existing) => ({ ...existing, version })))
    setBlocks(
      (all) =>
        all?.map((block) => {
          if (block.id !== selected.id) return block
          const saved = withSavedTranslations(block, version, patch.translations, body?.data?.statuses)
          return anchorSent ? { ...saved, anchor_id: patch.anchorId ?? null } : saved
        }) ?? all,
    )
    if (anchorSent) forgetAnchors(slug)
    const saved = patch.translations.map((translation) => translation.locale)
    setFeedback({
      kind: 'ok',
      message: `Saved${saved.length ? ` in ${languageList(saved)}` : ''}. It goes live with the next publish.`,
    })
    void reloadPages()
    void refreshPlan()
  }, [selected, draft, busy, mark, definition, sourceLocale, locale, slug, reloadPages, refreshPlan])

  useSaveShortcut(() => void save(), selectedDirty && busy === null)

  /** After a refused save: the server's version into the form, the person's draft kept beside it. */
  async function reloadSection() {
    if (!selected || !draft) return
    const id = selected.id
    const mine = draft
    const element = document.activeElement
    setBusy('reload')
    const response = await apiFetch(`/api/admin/pages/${slug}`).catch(() => null)
    const body = response?.ok ? await response.json().catch(() => null) : null
    setBusy(null)
    const fresh = (body?.data?.blocks as EditorBlock[] | undefined)?.find((block) => block.id === id)
    if (!fresh) {
      setFeedback({
        kind: 'err',
        message: body ? 'This section is no longer on the page. Your edits are still in the form.' : 'The page did not load. Try again.',
      })
      return
    }
    const [freshDraft] = Object.values(buildDrafts([fresh], definitionsByType, locales, sourceLocale))
    if (!freshDraft) return
    setBlocks((all) => all?.map((block) => (block.id === id ? fresh : block)) ?? all)
    setWork((current) => replaceDraft(current, id, freshDraft))
    setConflicts((all) => ({ ...all, [id]: reloaded(all[id], mine, freshDraft) }))
    setFeedback(null)
    setRefocus({ element })
  }

  /** What the person had typed that the reloaded section doesn't hold, for the language on screen. */
  const conflictLines: ConflictLine[] = useMemo(() => {
    if (conflict?.kind !== 'reloaded' || !draft || !definition) return []
    const own = leafDifferences(conflict.mine.settings, draft.settings).map((d) => ({ ...d, path: `settings:${d.path}` }))
    const text = leafDifferences(conflict.mine.content[locale] ?? {}, draft.content[locale] ?? {}).map((d) => ({
      ...d,
      path: `content:${d.path}`,
    }))
    const visibility =
      conflict.mine.isVisible === draft.isVisible ? [] : [{ path: 'visible:', mine: conflict.mine.isVisible, theirs: draft.isVisible }]
    return [...visibility, ...own, ...text].map((difference) => {
      const [, path = ''] = difference.path.split(/:(.*)/s)
      const label = difference.path.startsWith('visible:') ? 'Shown on the page' : fieldLabel(definition.form, path)
      return { key: difference.path, label, mine: difference.mine }
    })
  }, [conflict, draft, definition, locale])

  function bringBackMine(key: string) {
    if (conflict?.kind !== 'reloaded') return
    const mine = conflict.mine
    const [where, path = ''] = key.split(/:(.*)/s)
    if (where === 'visible') edit('own', (existing) => ({ ...existing, isVisible: mine.isVisible }))
    else if (where === 'settings') handleChange('settings', path, getAtPath(mine.settings, path))
    else handleChange('content', path, getAtPath(mine.content[locale] ?? {}, path))
  }

  const conflictElsewhere = useMemo(
    () =>
      conflict?.kind === 'reloaded' && draft
        ? otherLocalesWithDifferences(conflict.mine.content, draft.content, locale)
        : [],
    [conflict, draft, locale],
  )

  async function dismissConflict() {
    if (!selectedId) return
    if (conflictLines.length > 0 || conflictElsewhere.length > 0) {
      const yes = await confirm({
        title: 'Discard your text?',
        body: 'What you had typed and not brought back into the form is thrown away, in every language.',
        confirmLabel: 'Discard',
        danger: true,
      })
      if (!yes) return
    }
    setConflicts((current) => withoutKey(current, selectedId))
  }

  async function createPage(next: string): Promise<string | null> {
    const { response, body } = await send(() => apiFetch('/api/admin/pages', jsonInit('POST', { slug: next })))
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
  } else if (loadError && blocks.length === 0) {
    body = (
      <div className="empty">
        <h2>{loadError}</h2>
        <p>It may have been renamed or deleted. The list beside this shows the pages that exist.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={() => void load()}>
            Try again
          </button>
          <button type="button" className="btn btn-outline" onClick={() => go(HOME_VIEW)}>
            Open the front page
          </button>
        </div>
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
              onMoveToPage={(target) => void moveToPage(selected.id, target)}
              onRemove={() => void remove(selected.id)}
            />
          }
          meta={
            <>
              <LocaleSwitch
                locales={locales}
                locale={locale}
                panelId={PANEL_ID}
                stale={(code) => selected.translations[code]?.status === 'stale'}
                unsaved={(code) => Boolean(mark?.locales.includes(code))}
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
                  disabled={busy !== null}
                  onChange={(event) => edit('own', (existing) => ({ ...existing, isVisible: event.target.checked }))}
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
              <HistoryButton
                target={{ type: 'block', id: selected.id, key: 'settings' }}
                label={`${definition.label}: its settings, visibility and anchor`}
                current={{ settings: draft.settings, isVisible: draft.isVisible, anchorId: draft.anchorId || null }}
                disabled={busy !== null}
                onUse={(value, replacedAt) => {
                  edit('own', (existing) => ({ ...existing, ...value, anchorId: value.anchorId ?? '' }))
                  setFeedback({ kind: 'warn', message: `The form holds the settings from before ${dateTime(replacedAt)}. Save to keep them.` })
                }}
              >
                Earlier settings
              </HistoryButton>
            </>
          }
        />

        {conflict?.kind === 'refused' && (
          <ConflictNotice what="section" busy={busy === 'reload'} onReload={() => void reloadSection()} />
        )}
        <FeedbackNotice feedback={feedback} />
        {loadError && <Notice kind="err">{loadError} What is shown may be out of date.</Notice>}
        {locale !== sourceLocale && !selected.translations[locale] && (
          <Notice kind="warn">
            No {locale.toUpperCase()} text yet. The fields start from {sourceLocale.toUpperCase()}; saving makes them
            the {locale.toUpperCase()} version.
          </Notice>
        )}

        <LocalePanel id={PANEL_ID} locale={locale} className="grid gap-5">
          {conflict?.kind === 'reloaded' && (
            <ConflictPanel
              lines={conflictLines}
              elsewhere={conflictElsewhere}
              onUse={bringBackMine}
              onDismiss={() => void dismissConflict()}
            />
          )}
          <IssueNotice issues={localIssues} what="section" locale={locale} sourceLocale={sourceLocale} />
          <BlockForm
            fields={definition.form}
            content={draft.content[locale] ?? {}}
            settings={draft.settings}
            errors={shownErrors}
            disabled={busy !== null}
            locale={locale}
            sourceLocale={sourceLocale}
            onChange={handleChange}
            onOpenCollection={(key) => go({ kind: 'collection', key })}
          />
          <Panel title="Anchor" help="The same in every language.">
            <FieldShell
              id="section-anchor"
              label="Anchor"
              hideLabel
              help={
                draft.anchorId
                  ? `Links to ${pagePath(slug)}#${draft.anchorId.trim()} land on this section.`
                  : 'A name a link can land on, such as case-studies. Empty for none.'
              }
              errors={[anchorError]}
            >
              <span className="anchor-input">
                <span aria-hidden="true">#</span>
                <input
                  id="section-anchor"
                  className="input input-mono"
                  type="text"
                  value={draft.anchorId ?? ''}
                  spellCheck={false}
                  placeholder="case-studies"
                  disabled={busy !== null}
                  aria-invalid={anchorError ? true : undefined}
                  aria-describedby={noteId('section-anchor')}
                  onChange={(event) => {
                    setAnchorRefusal(null)
                    const next = event.target.value.replace(/^#/, '').replace(/\s+/g, '-')
                    edit('own', (existing) => ({ ...existing, anchorId: next }))
                  }}
                />
              </span>
            </FieldShell>
          </Panel>
        </LocalePanel>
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
          <PageVersionMenu
            slug={slug}
            section={selected && definition ? { id: selected.id, label: definition.label } : null}
            disabled={busy !== null}
            unsaved={hasUnsaved}
            onChanged={() => void load()}
          />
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
          after={selected && definition ? definition.label : undefined}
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
            edit(locale, (existing) => ({ ...existing, content: { ...existing.content, [locale]: content } }))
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

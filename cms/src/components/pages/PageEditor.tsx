'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAtPath, setAtPath, type Locale } from '@norav/content-schema'
import { PAGES_VIEW } from '@/lib/admin-route'
import { ROOT_SLUG } from '@/lib/pages'
import { apiFetch, jsonInit, send } from '@/lib/api-client'
import {
  anchorProblem,
  buildDrafts,
  editDraft,
  emptyWork,
  isDirty,
  mergeReloaded,
  rebaseHeld,
  previewPatch,
  replaceDraft,
  toFormErrors,
  withFieldCopied,
  withFieldEdited,
  withCopiedKept,
  withoutKey,
  withReviewed,
  withSourceCopied,
  type Draft,
  type EditorBlock,
  type Work,
} from '@/lib/page-drafts'
import { fieldLabel, leafDifferences, otherLocalesWithDifferences, reloaded } from '@/lib/draft-diff'
import { blockIssues, problemLines } from '@/lib/form-errors'
import { dateTime } from '@/lib/format'
import { pagePath, useAdmin, useScreenCommands, useUnsaved } from '../shell/admin-context'
import { FeedbackNotice, SaveState, type Feedback } from '../ui/feedback'
import { ScreenBar, ScreenHead, Skeleton, useSaveShortcut } from '../ui/screen'
import { ChevronLeftIcon, PlusIcon, SettingsIcon } from '../ui/icons'
import { useConfirm } from '../ui/confirm'
import { useCopyUndo, useToast } from '../ui/toast'
import { focusBack, focusIsLost, mainRegion } from '../ui/focus'
import { useStateRef } from '../ui/state-ref'
import { RecoveryBanner } from '../ui/kept-drafts'
import type { FieldSource } from '../form/BlockForm'
import type { ConflictLine } from '../form/ConflictPanel'
import { PageTree } from './PageTree'
import { PANEL_ID, SectionEditor } from './SectionEditor'
import { AddSectionDialog } from './AddSectionDialog'
import { listingFieldId } from './ListingFields'
import { NewPageDialog, type NewPageInput } from './NewPageDialog'
import { PageSettingsDialog, type SectionWords } from './PageSettingsDialog'
import { BlockHistoryDialog } from './BlockHistoryDialog'
import { useSectionSaving, type Conflict, type Refusal } from './use-section-saving'
import { usePageStructure, type Busy } from './use-page-structure'
import { useRevealField } from './use-reveal-field'
import { PageVersionMenu } from '../admin/PageVersionMenu'
import { ScreenPreview } from '../preview/ScreenPreview'
import { PreviewToggle } from '../preview/PreviewSplit'
import { closePreview, SIDE_BY_SIDE, togglePreview } from '../preview/preview-settings'

export type Pane = 'list' | 'editor'
type Open = 'add' | 'settings' | 'history' | 'new-page' | 'duplicate' | null

/** What a click in the preview focuses: the open section's first field. */
const FIRST_FIELD =
  'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), [contenteditable="true"]'

export function PageEditor({ slug, pane, onPane }: { slug: string; pane: Pane; onPane: (pane: Pane) => void }) {
  const { definitions, locales, sourceLocale, pages, go, reloadPages, plan, refreshPlan, reveal, revealing, revealed } =
    useAdmin()
  const confirm = useConfirm()
  const toast = useToast()
  const copyUndo = useCopyUndo()
  const definitionsByType = useMemo(() => new Map(definitions.map((d) => [d.type, d])), [definitions])

  const [blocks, blocksRef, updateBlocks] = useStateRef<EditorBlock[] | null>(null)
  const [work, workRef, updateWork] = useStateRef<Work<Draft>>(emptyWork)
  const [conflicts, conflictsRef, setConflicts] = useStateRef<Record<string, Conflict>>({})
  const [selectedId, selectedRef, setSelectedId] = useStateRef('')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [locale, setLocale] = useState<Locale>(sourceLocale)
  const [busy, setBusy] = useState<Busy | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  /** The server's refusal of an anchor: taken on that page, or not a name it takes. */
  const [anchorRefusal, setAnchorRefusal] = useState<string | null>(null)
  const [open, setOpen] = useState<Open>(null)
  const [refocus, setRefocus] = useState<{ element: Element | null } | null>(null)
  const { request: requestReveal, path: revealPath } = useRevealField()
  /** A section picked in the preview, whose first field takes the focus once it is drawn. */
  const [focusFirst, setFocusFirst] = useState<string | null>(null)

  const { drafts, dirty } = work
  const page = pages.find((candidate) => candidate.slug === slug)
  const selected = blocks?.find((block) => block.id === selectedId)
  const draft = selectedId ? drafts[selectedId] : undefined
  const definition = selected ? definitionsByType.get(selected.type) : undefined
  const mark = selectedId ? dirty[selectedId] : undefined
  const conflict = selectedId ? conflicts[selectedId] : undefined

  const onRefused = useCallback(
    ({ id, body, anchorTaken }: Refusal) => {
      const label = definitionsByType.get(blocksRef.current?.find((block) => block.id === id)?.type ?? '')?.label
      if (id !== selectedRef.current) {
        setFeedback({ kind: 'err', message: `“${label ?? 'A section'}” did not save: ${body?.error?.message ?? 'the server refused it'}.` })
        return
      }
      if (anchorTaken) {
        setAnchorRefusal(body?.error?.message ?? 'Another section on this page has that anchor.')
        setFeedback({ kind: 'err', message: 'Not saved: the anchor is taken. Your edits are still in the form.' })
        return
      }
      const refusedAnchor = body?.error?.fields?.find((field) => field.path === 'anchorId')
      if (refusedAnchor) setAnchorRefusal(refusedAnchor.message)
      setFieldErrors(toFormErrors(body?.error?.fields, locale, 'settings'))
      setFeedback({
        kind: 'err',
        message: body?.error?.message ?? 'Save failed. Your edits are still in the form.',
        details: problemLines(body?.error?.fields),
      })
    },
    [definitionsByType, blocksRef, selectedRef, locale],
  )

  const onSaved = useCallback(() => {
    setFieldErrors({})
    setFeedback((current) => (current?.kind === 'err' ? null : current))
    void reloadPages()
    void refreshPlan()
  }, [reloadPages, refreshPlan])

  const saving = useSectionSaving({
    slug,
    definitionsByType,
    locales,
    sourceLocale,
    blocks,
    blocksRef,
    updateBlocks,
    work,
    workRef,
    updateWork,
    conflicts,
    conflictsRef,
    setConflicts,
    onRefused,
    onSaved,
  })
  const { autosave, checkKept } = saving

  const hasUnsaved = Object.values(dirty).some(isDirty) || Object.values(conflicts).some((c) => c.kind === 'reloaded')
  const saveBeforeLeaving = useCallback(async () => {
    const outcome = await autosave.saveNow()
    return outcome.kind === 'saved' && !Object.values(conflictsRef.current).some((c) => c.kind === 'reloaded')
  }, [autosave, conflictsRef])
  useUnsaved(hasUnsaved, saveBeforeLeaving)

  /**
   * Reads the page. Drafts with unsaved edits are kept as they are and every
   * other draft takes the server's text, so adding, removing or moving a
   * section never costs what is being typed in another.
   */
  const keptChecked = useRef(false)
  const load = useCallback(
    async (selectId?: string) => {
      const response = await apiFetch(`/api/admin/pages/${slug}`).catch(() => null)
      if (!response?.ok) {
        setLoadError(response?.status === 404 ? 'There is no page at this address.' : 'This page did not load.')
        updateBlocks((current) => current ?? [])
        return false
      }
      const body = await response.json()
      const next = body.data.blocks as EditorBlock[]
      const fresh = buildDrafts(next, definitionsByType, locales, sourceLocale)
      setLoadError(null)
      updateBlocks(() => next)
      const before = workRef.current
      updateWork((current) => mergeReloaded(current, fresh))
      const after = workRef.current
      setConflicts((current) => rebaseHeld(current, before, after))
      setSelectedId((current) => {
        const wanted = selectId ?? current
        return next.some((b) => b.id === wanted) ? wanted : (next[0]?.id ?? '')
      })
      if (!keptChecked.current) {
        keptChecked.current = true
        checkKept(fresh)
      }
      return true
    },
    [slug, definitionsByType, locales, sourceLocale, updateBlocks, workRef, updateWork, setConflicts, setSelectedId, checkKept],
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
  const restoreFocus = useCallback((element: Element | null) => setRefocus({ element }), [])

  const structure = usePageStructure({
    slug,
    definitionsByType,
    sourceLocale,
    blocksRef,
    updateBlocks,
    workRef,
    updateWork,
    conflictsRef,
    load,
    hold: autosave.hold,
    saveNow: autosave.saveNow,
    setBusy,
    setFeedback,
    restoreFocus,
    reloadPages,
    refreshPlan,
    toast,
    confirm,
    go,
  })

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

  const select = useCallback(
    (id: string) => {
      setSelectedId(id)
      setFieldErrors({})
      setAnchorRefusal(null)
      setFeedback(null)
      onPane('editor')
    },
    [setSelectedId, onPane],
  )

  /** Changes the open section, or `id` for an action that outlives the selection. */
  function edit(part: Locale | 'own', update: (draft: Draft) => Draft, id = selectedRef.current) {
    if (id) updateWork((current) => editDraft(current, id, part, update))
  }

  function handleChange(source: FieldSource, path: string, value: unknown) {
    if (source === 'settings') {
      edit('own', (existing) => ({ ...existing, settings: setAtPath(existing.settings, path, value) }))
      return
    }
    edit(locale, (existing) => withFieldEdited(existing, locale, path, value))
  }

  /** The whole section's source text into the language on screen, marked as not translated, with Undo. */
  function copyAll() {
    if (!definition || !draft || locale === sourceLocale) return
    const before = { content: draft.content[locale], copied: draft.copied }
    const id = selectedId
    const into = locale
    const form = definition.form
    edit(into, (existing) => withSourceCopied(existing, into, sourceLocale, form), id)
    copyUndo.offer(into, sourceLocale, () =>
      edit(
        into,
        (existing) => ({ ...existing, content: { ...existing.content, [into]: before.content ?? {} }, copied: before.copied }),
        id,
      ),
    )
  }

  /** One field's source text into the language on screen. */
  function copyField(path: string) {
    if (locale === sourceLocale) return
    edit(locale, (existing) => withFieldCopied(existing, locale, sourceLocale, path))
  }

  /** After a refused save: the server's version into the form, the person's draft kept beside it. */
  async function reloadSection() {
    if (!selected || !draft) return
    const id = selected.id
    const element = document.activeElement
    setBusy('reload')
    // Read under the hold: another section's save can't land between this read and the merge.
    const { mine, body } = await autosave.hold(async () => {
      const response = await apiFetch(`/api/admin/pages/${slug}`).catch(() => null)
      return {
        mine: workRef.current.drafts[id] ?? draft,
        body: response?.ok ? await response.json().catch(() => null) : null,
      }
    })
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
    copyUndo.clear()
    updateBlocks((all) => all?.map((block) => (block.id === id ? fresh : block)) ?? all)
    updateWork((current) => replaceDraft(current, id, freshDraft))
    setConflicts((all) => ({ ...all, [id]: reloaded(all[id], mine, freshDraft, mine.version) }))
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
      conflict?.kind === 'reloaded' && draft ? otherLocalesWithDifferences(conflict.mine.content, draft.content, locale) : [],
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

  async function createPage(input: NewPageInput): Promise<string | null> {
    const { response, body } = await send(() => apiFetch('/api/admin/pages', jsonInit('POST', input)))
    if (!response?.ok) {
      const fields: { message: string }[] = body?.error?.fields ?? []
      return fields.length > 0 ? fields.map((field) => field.message).join(' ') : (body?.error?.message ?? 'That did not work.')
    }
    await reloadPages()
    void refreshPlan()
    setOpen(null)
    go({ kind: 'page', slug: input.slug })
    return null
  }

  function addSection(type: string) {
    setOpen(null)
    void structure.add(type, selected && definition ? selected.id : null).then((added) => added && onPane('editor'))
  }

  const saveAll = useCallback(() => void autosave.saveNow(), [autosave])
  useSaveShortcut(saveAll, true)

  const step = useCallback(
    (delta: number) => {
      const list = blocksRef.current ?? []
      const index = list.findIndex((block) => block.id === selectedRef.current)
      const next = list[Math.min(list.length - 1, Math.max(0, index + delta))]
      if (next) select(next.id)
    },
    [blocksRef, selectedRef, select],
  )
  const commands = useMemo(
    () => ({
      saveAll,
      preview: togglePreview,
      addSection: () => setOpen('add'),
      newPage: () => setOpen('new-page'),
      nextSection: () => step(1),
      previousSection: () => step(-1),
    }),
    [saveAll, step],
  )
  useScreenCommands(commands)

  const patchFor = useCallback(
    (code: Locale) => (selected && draft && definition ? previewPatch(selected.id, definition.form, draft, mark, code, sourceLocale) : null),
    [selected, draft, definition, mark, sourceLocale],
  )
  // A save, a move or a reload changes the sections; a write the server confirmed changes the plan.
  const saved = useMemo(() => ({ blocks, plan }), [blocks, plan])

  const pick = useCallback(
    (id: string, page: string) => {
      // Over the form on a narrow screen: out of the way of the field it opens.
      if (!window.matchMedia(SIDE_BY_SIDE).matches) closePreview()
      if (page !== slug) {
        reveal({ kind: 'section', slug: page, id })
        return
      }
      select(id)
      setFocusFirst(id)
    },
    [slug, reveal, select],
  )
  useEffect(() => {
    if (!focusFirst || focusFirst !== selectedId) return
    const frame = window.requestAnimationFrame(() => {
      const field = document.getElementById(PANEL_ID)?.querySelector<HTMLElement>(FIRST_FIELD)
      field?.focus({ preventScroll: true })
      field?.scrollIntoView?.({ block: 'nearest' })
      setFocusFirst(null)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [focusFirst, selectedId])

  // The Translations screen asked for this page's search listing: its settings open in that language.
  const [settingsLocale, setSettingsLocale] = useState<Locale | undefined>(undefined)
  useEffect(() => {
    if (revealing?.kind !== 'seo' || revealing.slug !== slug || !page) return
    setSettingsLocale(revealing.locale)
    setOpen('settings')
    if (revealing.field) requestReveal(listingFieldId(revealing.field, revealing.locale ?? sourceLocale), '')
    revealed()
  }, [revealing, slug, page, revealed, requestReveal, sourceLocale])

  // A search hit or the palette asked for a section here: open it, in its language, at its field.
  useEffect(() => {
    if (revealing?.kind !== 'section' || revealing.slug !== slug || !blocks) return
    if (blocks.some((block) => block.id === revealing.id)) {
      select(revealing.id)
      if (revealing.locale) setLocale(revealing.locale)
      if (revealing.field) requestReveal([`content-${revealing.field}`, `settings-${revealing.field}`], revealing.field)
    } else {
      setFeedback({ kind: 'warn', message: 'That section is no longer on this page.' })
    }
    revealed()
  }, [revealing, slug, blocks, select, revealed, requestReveal])

  const pageName = slug === ROOT_SLUG ? 'Home' : slug
  const index = blocks && selected ? blocks.indexOf(selected) : -1
  const dirtyCount = Object.values(dirty).filter(isDirty).length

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
          <button type="button" className="btn btn-outline" onClick={() => go(PAGES_VIEW)}>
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
      <SectionEditor
        slug={slug}
        definition={definition}
        block={selected}
        draft={draft}
        mark={mark}
        index={index}
        total={blocks.length}
        locale={locale}
        locales={locales}
        sourceLocale={sourceLocale}
        busy={busy !== null}
        reloading={busy === 'reload'}
        feedback={feedback}
        loadError={loadError}
        conflict={conflict}
        conflictLines={conflictLines}
        conflictElsewhere={conflictElsewhere}
        localIssues={localIssues}
        errors={shownErrors}
        anchorError={anchorError}
        revealPath={revealPath}
        onLocale={(next) => {
          setLocale(next)
          setFieldErrors({})
        }}
        onVisible={(visible) => edit('own', (existing) => ({ ...existing, isVisible: visible }))}
        onHistory={() => setOpen('history')}
        onUseOwn={(own, replacedAt) => {
          edit('own', (existing) => ({ ...existing, ...own, anchorId: own.anchorId ?? '' }))
          setFeedback({ kind: 'warn', message: `The form holds the settings from before ${dateTime(replacedAt)}. They save on their own.` })
        }}
        onMove={(delta) => structure.reorder(index, index + delta)}
        onDuplicate={(target) => void structure.duplicate(selected.id, target)}
        onMoveToPage={(target) => void structure.moveToPage(selected.id, target)}
        onRemove={() => void structure.remove(selected.id)}
        onCopyAll={copyAll}
        onCopyField={copyField}
        onChange={handleChange}
        onAnchor={(value) => {
          setAnchorRefusal(null)
          edit('own', (existing) => ({ ...existing, anchorId: value }))
        }}
        onReload={() => void reloadSection()}
        onUseMine={bringBackMine}
        onDismissConflict={() => void dismissConflict()}
        onOpenCollection={(key) => go({ kind: 'collection', key })}
        onSaveNow={saveBeforeLeaving}
        onReviewed={(reviewed) => {
          updateBlocks((all) => all?.map((candidate) => (candidate.id === selected.id ? withReviewed(candidate, reviewed) : candidate)) ?? all)
          updateWork((all) => withCopiedKept(all, selected.id, reviewed))
          void refreshPlan()
        }}
      />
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
        onReorder={structure.reorder}
        onAddSection={() => setOpen('add')}
        onNewPage={() => setOpen('new-page')}
        onSettings={() => setOpen('settings')}
      />

      <ScreenPreview
        ask={{ page: slug }}
        editable
        selected={selectedId || null}
        patchFor={patchFor}
        saved={saved}
        locale={locale}
        onPick={pick}
      >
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
              unsaved={hasUnsaved || autosave.status.saving}
              onChanged={() => {
                void autosave.hold(() => load())
                // A copy brings the page's listing back too, which its settings read from the list.
                void reloadPages()
              }}
            />
            {blocks && blocks.length > 0 && (
              <>
                <SaveState status={autosave.status} />
                <PreviewToggle />
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={saveAll}
                  disabled={busy !== null || dirtyCount === 0 || autosave.status.saving}
                  title="Save every section with unsaved edits now (Ctrl/⌘ S). Edits also save on their own."
                >
                  {dirtyCount > 1 ? `Save all (${dirtyCount})` : 'Save all'}
                </button>
              </>
            )}
          </ScreenBar>
          <div className="screen">
            {saving.recovery && (
              <RecoveryBanner
                drafts={saving.recovery.drafts}
                what={saving.recovery.what}
                onRestore={saving.recovery.restore}
                onDiscard={saving.recovery.discard}
              />
            )}
            {body}
          </div>
        </div>
      </ScreenPreview>

      {open === 'add' && (
        <AddSectionDialog
          available={available}
          after={selected && definition ? definition.label : undefined}
          onAdd={addSection}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'new-page' && <NewPageDialog onCreate={createPage} onClose={() => setOpen(null)} />}
      {open === 'duplicate' && page && (
        <NewPageDialog duplicateOf={page.slug} onCreate={createPage} onClose={() => setOpen(null)} />
      )}
      {open === 'settings' && page && (
        <PageSettingsDialog
          page={page}
          firstSection={firstSectionWords(blocks)}
          initialLocale={settingsLocale}
          onDuplicate={() => {
            setOpen('duplicate')
            setSettingsLocale(undefined)
          }}
          onClose={() => {
            setOpen(null)
            setSettingsLocale(undefined)
          }}
          onSaved={(next) => {
            setOpen(null)
            setSettingsLocale(undefined)
            if (next !== slug) go({ kind: 'page', slug: next })
          }}
          onDeleted={() => {
            setOpen(null)
            go(PAGES_VIEW)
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
              message: `The form holds the text from before ${dateTime(replacedAt)}. It saves on its own in a moment.`,
            })
          }}
        />
      )}
    </div>
  )
}

/**
 * What the page's first section says, per language: the site's listing falls
 * back to it when the page's own title or description is empty. Only a shown
 * section counts, as only a shown one is published.
 */
function firstSectionWords(blocks: EditorBlock[] | null): SectionWords {
  const first = blocks?.find((block) => block.is_visible)
  if (!first) return {}
  return Object.fromEntries(
    Object.entries(first.translations).map(([locale, { content }]) => [
      locale,
      {
        title: typeof content.title === 'string' ? content.title : undefined,
        description: typeof content.description === 'string' ? content.description : undefined,
      },
    ]),
  )
}

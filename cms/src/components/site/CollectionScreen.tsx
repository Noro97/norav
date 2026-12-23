'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Locale, SerializedCollectionDefinition } from '@norav/content-schema'
import { getAtPath, setAtPath } from '@norav/content-schema'
import { apiFetch, type ApiBody } from '@/lib/api-client'
import { entryIssues, toFormErrors, problemLines } from '@/lib/form-errors'
import {
  editDraft,
  emptyWork,
  isDirty,
  mergeReloaded,
  rebaseHeld,
  replaceDraft,
  withFieldCopied,
  withCopiedKept,
  withFieldEdited,
  withoutKey,
  withSourceCopied,
  type Work,
} from '@/lib/page-drafts'
import { fieldLabel, leafDifferences, otherLocalesWithDifferences, reloaded } from '@/lib/draft-diff'
import { useAdmin, useScreenCommands, useUnsaved } from '../shell/admin-context'
import { FeedbackNotice, Notice, SaveState, type Feedback } from '../ui/feedback'
import { LocalePanel, LocaleSwitch, ScreenBar, ScreenHead, Skeleton, useSaveShortcut } from '../ui/screen'
import { CopyIcon, PlusIcon } from '../ui/icons'
import { Dialog } from '../ui/Dialog'
import { useConfirm } from '../ui/confirm'
import { useCopyUndo, useToast } from '../ui/toast'
import { RecoveryBanner } from '../ui/kept-drafts'
import { useStateRef } from '../ui/state-ref'
import { BlockForm, type FieldSource } from '../form/BlockForm'
import { IssueNotice } from '../form/IssueNotice'
import { ConflictNotice, ConflictPanel, type ConflictLine } from '../form/ConflictPanel'
import { useRevealField } from '../pages/use-reveal-field'
import { buildEntryDrafts, type CollectionEntry, type EntryDraft } from './entry-drafts'
import { EntryTable } from './EntryTable'
import { useEntrySaving, type EntryConflict } from './use-entry-saving'
import { useEntryStructure, type EntryBusy } from './use-entry-structure'
import { EntryHistory } from '../admin/EntryHistory'
import { ReviewBar } from '../translations/ReviewBar'
import { useSideBySide } from '../translations/side-by-side'
import { useReview } from '../translations/use-review'
import { PreviewToggle } from '../preview/PreviewSplit'
import { ScreenPreview } from '../preview/ScreenPreview'
import { togglePreview } from '../preview/preview-settings'
import { dateTime } from '@/lib/format'

const PANEL_ID = 'entry-fields'

/**
 * A collection: rows shared by every page that shows them, like the menu or
 * the projects. A table, because what matters about a row — shown or hidden,
 * a stale translation, unsaved — is compared across rows. A row is edited in
 * a drawer beside the table, which stays in view. Edits save themselves once
 * typing pauses; closing the drawer never loses them.
 */
export function CollectionScreen({ definition }: { definition: SerializedCollectionDefinition }) {
  const { locales, sourceLocale, refreshPlan, revealing, revealed } = useAdmin()
  const confirm = useConfirm()
  const toast = useToast()
  const copyUndo = useCopyUndo()
  const [entries, entriesRef, updateEntries] = useStateRef<CollectionEntry[] | null>(null)
  const [work, workRef, updateWork] = useStateRef<Work<EntryDraft>>(emptyWork)
  const [conflicts, conflictsRef, setConflicts] = useStateRef<Record<string, EntryConflict>>({})
  const [openId, openIdRef, setOpenId] = useStateRef('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [locale, setLocale] = useState<Locale>(sourceLocale)
  const [busy, setBusy] = useState<EntryBusy | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const { request: requestReveal, path: revealPath } = useRevealField()
  const keptChecked = useRef(false)

  const { drafts, dirty } = work

  const titleOf = useCallback(
    (id: string) => {
      const entry = entriesRef.current?.find((candidate) => candidate.id === id)
      const value = getAtPath(
        workRef.current.drafts[id]?.content[sourceLocale] ?? entry?.translations[sourceLocale]?.data ?? {},
        definition.titleField,
      )
      return String(value || 'Untitled')
    },
    [entriesRef, workRef, sourceLocale, definition.titleField],
  )

  const onRefused = useCallback(
    (id: string, body: ApiBody | null) => {
      if (id !== openIdRef.current) {
        setFeedback({ kind: 'err', message: `“${titleOf(id)}” did not save: ${body?.error?.message ?? 'the server refused it'}.` })
        return
      }
      setFieldErrors(toFormErrors(body?.error?.fields, locale, 'data'))
      setFeedback({
        kind: 'err',
        message: body?.error?.message ?? 'Save failed. Your edits are still in the form.',
        details: problemLines(body?.error?.fields),
      })
    },
    [openIdRef, titleOf, locale],
  )

  const onSaved = useCallback(() => {
    setFieldErrors({})
    setFeedback((current) => (current?.kind === 'err' ? null : current))
    void refreshPlan()
  }, [refreshPlan])

  const { autosave, checkKept, recovery } = useEntrySaving({
    definition,
    locales,
    sourceLocale,
    entries,
    entriesRef,
    updateEntries,
    work,
    workRef,
    updateWork,
    conflicts,
    conflictsRef,
    setConflicts,
    onRefused,
    onSaved,
  })

  const hasUnsaved = Object.values(dirty).some(isDirty) || Object.values(conflicts).some((c) => c.kind === 'reloaded')
  const saveBeforeLeaving = useCallback(async () => {
    const outcome = await autosave.saveNow()
    return outcome.kind === 'saved' && !Object.values(conflictsRef.current).some((c) => c.kind === 'reloaded')
  }, [autosave, conflictsRef])
  useUnsaved(hasUnsaved, saveBeforeLeaving)

  /** Reads the rows. A row with unsaved edits keeps them; every other row takes the server's. */
  const load = useCallback(
    async (openAfter?: string) => {
      const response = await apiFetch(`/api/admin/entries?collection=${definition.key}`).catch(() => null)
      const body = response?.ok ? await response.json().catch(() => null) : null
      const next = body?.data?.entries as CollectionEntry[] | undefined
      if (!next) {
        setLoadFailed(true)
        return false
      }
      setLoadFailed(false)
      const fresh = buildEntryDrafts(next, definition, locales, sourceLocale)
      updateEntries(() => next)
      const before = workRef.current
      updateWork((current) => mergeReloaded(current, fresh))
      const after = workRef.current
      setConflicts((current) => rebaseHeld(current, before, after))
      // Nothing opens on its own: a drawer in front of the table on every load would hide it.
      setOpenId((current) => openAfter ?? (next.some((entry) => entry.id === current) ? current : ''))
      if (!keptChecked.current) {
        keptChecked.current = true
        checkKept(fresh)
      }
      return true
    },
    [definition, locales, sourceLocale, updateEntries, workRef, updateWork, setConflicts, setOpenId, checkKept],
  )

  useEffect(() => {
    void load()
  }, [load])

  const structure = useEntryStructure({
    collection: definition.key,
    entriesRef,
    updateEntries,
    workRef,
    updateWork,
    conflictsRef,
    load,
    hold: autosave.hold,
    saveNow: autosave.saveNow,
    title: titleOf,
    setBusy,
    setFeedback,
    refreshPlan,
    toast,
  })

  const open = entries?.find((entry) => entry.id === openId)
  const draft = openId ? drafts[openId] : undefined
  const mark = openId ? dirty[openId] : undefined
  const conflict = openId ? conflicts[openId] : undefined
  const translating = locale !== sourceLocale
  const [sideBySide, setSideBySide] = useSideBySide()
  const openStatus = open?.translations[locale]?.status
  const review = useReview(open ? { type: 'entry', id: open.id } : null, locale, sourceLocale, `${open?.version}:${openStatus ?? ''}`)
  const compared = translating && sideBySide

  function markedReviewed(id: string, reviewed: Locale) {
    updateEntries(
      (all) =>
        all?.map((entry) => {
          const existing = entry.translations[reviewed]
          if (entry.id !== id || !existing) return entry
          return { ...entry, translations: { ...entry.translations, [reviewed]: { ...existing, status: 'ready' } } }
        }) ?? all,
    )
    updateWork((current) => withCopiedKept(current, id, reviewed))
    void refreshPlan()
  }

  const localIssues = useMemo(
    () => (draft ? entryIssues(definition.key, draft.content[locale] ?? {}, draft.data) : {}),
    [definition.key, draft, locale],
  )
  const shownErrors = useMemo(() => ({ ...localIssues, ...fieldErrors }), [localIssues, fieldErrors])

  const openRow = useCallback(
    (id: string) => {
      setOpenId(id)
      setFieldErrors({})
      setFeedback(null)
    },
    [setOpenId],
  )

  // A search hit or the palette asked for a row here: open it, in its language, at its field.
  useEffect(() => {
    if (revealing?.kind !== 'row' || revealing.collection !== definition.key || !entries) return
    if (entries.some((entry) => entry.id === revealing.id)) {
      openRow(revealing.id)
      if (revealing.locale) setLocale(revealing.locale)
      if (revealing.field) requestReveal([`content-${revealing.field}`, `data-${revealing.field}`], revealing.field)
    } else {
      setFeedback({ kind: 'warn', message: 'That row is no longer in this collection.' })
    }
    revealed()
  }, [revealing, definition.key, entries, openRow, revealed, requestReveal])

  /** Changes the open row, or `id` for an action that outlives the drawer. */
  function edit(part: Locale | 'own', update: (draft: EntryDraft) => EntryDraft, id = openIdRef.current) {
    if (id) updateWork((current) => editDraft(current, id, part, update))
  }

  function handleChange(source: FieldSource, path: string, value: unknown) {
    if (source === 'data') {
      edit('own', (existing) => ({ ...existing, data: setAtPath(existing.data, path, value) }))
      return
    }
    edit(locale, (existing) => withFieldEdited(existing, locale, path, value))
  }

  /** The whole row's source text into the language on screen, marked as not translated, with Undo. */
  function copyAll() {
    if (!draft || !translating) return
    const before = { content: draft.content[locale], copied: draft.copied }
    const id = openId
    const into = locale
    edit(into, (existing) => withSourceCopied(existing, into, sourceLocale, definition.form), id)
    copyUndo.offer(into, sourceLocale, () =>
      edit(
        into,
        (existing) => ({ ...existing, content: { ...existing.content, [into]: before.content ?? {} }, copied: before.copied }),
        id,
      ),
    )
  }

  function copyField(path: string) {
    if (translating) edit(locale, (existing) => withFieldCopied(existing, locale, sourceLocale, path))
  }

  const saveAll = useCallback(() => void autosave.saveNow(), [autosave])
  useSaveShortcut(saveAll, true)
  const commands = useMemo(() => ({ saveAll, preview: togglePreview }), [saveAll])
  useScreenCommands(commands)

  /** After a refused save: the server's row into the form, the person's draft kept beside it. */
  async function reloadRow() {
    if (!open || !draft) return
    const id = open.id
    const mine = draft
    setBusy('reload')
    // Read under the hold: another row's save can't land between this read and the merge.
    const body = await autosave.hold(async () => {
      const response = await apiFetch(`/api/admin/entries?collection=${definition.key}`).catch(() => null)
      return response?.ok ? await response.json().catch(() => null) : null
    })
    setBusy(null)
    const fresh = (body?.data?.entries as CollectionEntry[] | undefined)?.find((entry) => entry.id === id)
    if (!fresh) {
      setFeedback({
        kind: 'err',
        message: body ? 'This row is no longer in the collection. Your edits are still in the form.' : 'The row did not load. Try again.',
      })
      return
    }
    const freshDraft = buildEntryDrafts([fresh], definition, locales, sourceLocale)[id]
    if (!freshDraft) return
    copyUndo.clear()
    updateEntries((all) => all?.map((entry) => (entry.id === id ? fresh : entry)) ?? all)
    updateWork((current) => replaceDraft(current, id, freshDraft))
    setConflicts((all) => ({ ...all, [id]: reloaded(all[id], mine, freshDraft, mine.version) }))
    setFeedback(null)
  }

  /** What the person had typed that the reloaded row doesn't hold, for the language on screen. */
  const conflictLines: ConflictLine[] = useMemo(() => {
    if (conflict?.kind !== 'reloaded' || !draft) return []
    const mine = conflict.mine
    const own = [
      ...(mine.isVisible === draft.isVisible ? [] : [{ path: 'visible:', mine: mine.isVisible }]),
      ...(mine.slug === draft.slug ? [] : [{ path: 'slug:', mine: mine.slug }]),
      ...leafDifferences(mine.data, draft.data).map((d) => ({ path: `data:${d.path}`, mine: d.mine })),
    ]
    const text = leafDifferences(mine.content[locale] ?? {}, draft.content[locale] ?? {}).map((d) => ({
      path: `content:${d.path}`,
      mine: d.mine,
    }))
    return [...own, ...text].map((difference) => {
      const [where, path = ''] = difference.path.split(/:(.*)/s)
      const label = where === 'visible' ? 'Shown on the site' : where === 'slug' ? 'Slug' : fieldLabel(definition.form, path)
      return { key: difference.path, label, mine: difference.mine }
    })
  }, [conflict, draft, locale, definition.form])

  function bringBackMine(key: string) {
    if (conflict?.kind !== 'reloaded') return
    const mine = conflict.mine
    const [where, path = ''] = key.split(/:(.*)/s)
    if (where === 'visible') edit('own', (existing) => ({ ...existing, isVisible: mine.isVisible }))
    else if (where === 'slug') edit('own', (existing) => ({ ...existing, slug: mine.slug }))
    else if (where === 'data') handleChange('data', path, getAtPath(mine.data, path))
    else handleChange('content', path, getAtPath(mine.content[locale] ?? {}, path))
  }

  const conflictElsewhere = useMemo(
    () => (conflict?.kind === 'reloaded' && draft ? otherLocalesWithDifferences(conflict.mine.content, draft.content, locale) : []),
    [conflict, draft, locale],
  )

  async function dismissConflict() {
    if (!openId) return
    if (conflictLines.length > 0 || conflictElsewhere.length > 0) {
      const yes = await confirm({
        title: 'Discard your text?',
        body: 'What you had typed and not brought back into the form is thrown away, in every language.',
        confirmLabel: 'Discard',
        danger: true,
      })
      if (!yes) return
    }
    setConflicts((current) => withoutKey(current, openId))
  }

  const dirtyCount = Object.values(dirty).filter(isDirty).length
  const saveAllButton = (
    <button type="button" className="btn btn-primary" onClick={saveAll} disabled={autosave.status.saving || dirtyCount === 0}>
      {dirtyCount > 1 ? `Save all (${dirtyCount})` : 'Save all'}
    </button>
  )

  return (
    <>
      <ScreenPreview ask={{ collection: definition.key }} saved={entries}>
        <ScreenBar crumbs={['Content', definition.label]}>
          {entries && <SaveState status={autosave.status} />}
          <PreviewToggle />
          <button type="button" className="btn btn-outline" onClick={() => void structure.add()} disabled={busy !== null || !entries}>
            <PlusIcon />
            Add a row
          </button>
          {saveAllButton}
        </ScreenBar>
        <div className="screen">
          <ScreenHead
            title={definition.label}
            lede={definition.description}
            meta={entries && <span className="label-mono">{entries.length} {entries.length === 1 ? 'row' : 'rows'}</span>}
          />
          {recovery && (
            <RecoveryBanner drafts={recovery.drafts} what={recovery.what} onRestore={recovery.restore} onDiscard={recovery.discard} />
          )}
          {!open && <FeedbackNotice feedback={feedback} />}

          {!entries ? (
            loadFailed ? (
              <Notice kind="err">
                <p className="m-0">This collection did not load.</p>
                <button type="button" className="btn btn-outline btn-sm mt-3" onClick={() => void load()}>
                  Try again
                </button>
              </Notice>
            ) : (
              <Skeleton lines={2} />
            )
          ) : entries.length === 0 ? (
            <div className="empty">
              <h2>No rows yet</h2>
              <p>Add the first one. It appears wherever the site shows {definition.label.toLowerCase()}.</p>
              <button type="button" className="btn btn-primary" onClick={() => void structure.add()} disabled={busy !== null}>
                <PlusIcon />
                Add a row
              </button>
            </div>
          ) : (
            <EntryTable
              entries={entries}
              drafts={drafts}
              unsaved={(id) => isDirty(dirty[id])}
              locales={locales}
              label={definition.label}
              busy={busy !== null}
              title={(entry) => titleOf(entry.id)}
              onOpen={openRow}
              onMove={structure.reorder}
              onDuplicate={(id) => void structure.duplicate(id)}
              onRemove={(id) => void structure.remove(id)}
            />
          )}
        </div>
      </ScreenPreview>

      {open && draft && (
        <Dialog
          drawer
          wide={compared}
          title={titleOf(open.id)}
          subtitle={definition.label}
          onClose={() => setOpenId('')}
          footer={
            <>
              <SaveState status={{ ...autosave.status, dirty: isDirty(mark) }} />
              <span className="spacer" />
              {saveAllButton}
            </>
          }
        >
          <div className="grid gap-5">
            <div className="flex flex-wrap items-center gap-3">
              <LocaleSwitch
                locales={locales}
                locale={locale}
                panelId={PANEL_ID}
                stale={(code) => open.translations[code]?.status === 'stale'}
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
                Shown on the site
              </label>
              {translating && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={copyAll} disabled={busy !== null}>
                  <CopyIcon />
                  Copy all from {sourceLocale.toUpperCase()}
                </button>
              )}
              <EntryHistory
                entryId={open.id}
                label={draft.slug || definition.label}
                locale={locale}
                sourceLocale={sourceLocale}
                own={{ data: draft.data, isVisible: draft.isVisible, slug: draft.slug }}
                content={draft.content[locale] ?? {}}
                source={draft.content[sourceLocale] ?? {}}
                disabled={busy !== null}
                onUseText={(content, replacedAt) => {
                  edit(locale, (existing) => ({ ...existing, content: { ...existing.content, [locale]: content } }))
                  setFeedback({ kind: 'warn', message: `The form holds the text from before ${dateTime(replacedAt)}. It saves on its own.` })
                }}
                onUseOwn={(own, replacedAt) => {
                  edit('own', (existing) => ({ ...existing, ...own }))
                  setFeedback({ kind: 'warn', message: `The form holds the row as it was before ${dateTime(replacedAt)}. It saves on its own.` })
                }}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="entry-slug">
                Slug
              </label>
              <input
                id="entry-slug"
                className="input input-mono"
                value={draft.slug}
                spellCheck={false}
                disabled={busy !== null}
                onChange={(event) => edit('own', (existing) => ({ ...existing, slug: event.target.value }))}
              />
            </div>
            <FeedbackNotice feedback={feedback} />
            {conflict?.kind === 'refused' && (
              <ConflictNotice what="row" busy={busy === 'reload'} onReload={() => void reloadRow()} />
            )}
            {translating && !open.translations[locale] && (
              <Notice kind="warn">
                No {locale.toUpperCase()} text yet. The fields start from {sourceLocale.toUpperCase()}.
              </Notice>
            )}
            {translating && (draft.copied?.[locale]?.length ?? 0) > 0 && (
              <Notice kind="warn">
                Some fields hold the {sourceLocale.toUpperCase()} text. They count as behind {sourceLocale.toUpperCase()} until
                you translate them.
              </Notice>
            )}
            <LocalePanel id={PANEL_ID} locale={locale} className="grid gap-5">
              {translating && (
                <ReviewBar
                  state={review}
                  locale={locale}
                  sourceLocale={sourceLocale}
                  sideBySide={sideBySide}
                  onSideBySide={setSideBySide}
                  busy={busy !== null}
                  flush={saveBeforeLeaving}
                  onReviewed={() => markedReviewed(open.id, locale)}
                />
              )}
              {conflict?.kind === 'reloaded' && (
                <ConflictPanel
                  lines={conflictLines}
                  elsewhere={conflictElsewhere}
                  onUse={bringBackMine}
                  onDismiss={() => void dismissConflict()}
                />
              )}
              <IssueNotice issues={localIssues} what="row" locale={locale} sourceLocale={sourceLocale} />
              <BlockForm
                key={`${open.id}:${locale}`}
                fields={definition.form}
                content={draft.content[locale] ?? {}}
                settings={{}}
                data={draft.data}
                errors={shownErrors}
                disabled={busy !== null}
                locale={locale}
                sourceLocale={sourceLocale}
                onChange={handleChange}
                onCopyFromSource={copyField}
                copied={draft.copied?.[locale]}
                revealPath={revealPath}
                compare={
                  compared
                    ? {
                        content: draft.content[sourceLocale] ?? {},
                        base: review.review?.cell.state === 'stale' ? review.review.base : null,
                      }
                    : undefined
                }
              />
            </LocalePanel>
          </div>
        </Dialog>
      )}
    </>
  )
}

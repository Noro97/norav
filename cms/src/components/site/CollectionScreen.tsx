'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Locale, SerializedCollectionDefinition } from '@norav/content-schema'
import { getAtPath, setAtPath } from '@norav/content-schema'
import { apiFetch, isStaleVersion, jsonInit, send, type ApiBody } from '@/lib/api-client'
import { entryIssues, toFormErrors, problemLines } from '@/lib/form-errors'
import {
  editDraft,
  emptyWork,
  isDirty,
  languageList,
  markSaved,
  mergeReloaded,
  replaceDraft,
  withoutKey,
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
import { useAdmin, useUnsaved } from '../shell/admin-context'
import { FeedbackNotice, Notice, SaveState, type Feedback } from '../ui/feedback'
import { LocalePanel, LocaleSwitch, ScreenBar, ScreenHead, Skeleton, useSaveShortcut } from '../ui/screen'
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from '../ui/icons'
import { Dialog } from '../ui/Dialog'
import { useConfirm } from '../ui/confirm'
import { focusBack, focusIsLost, mainRegion } from '../ui/focus'
import { BlockForm, type FieldSource } from '../form/BlockForm'
import { IssueNotice } from '../form/IssueNotice'
import { ConflictNotice, ConflictPanel, type ConflictLine } from '../form/ConflictPanel'
import { buildEntryDrafts, entryPatch, withSavedEntry, type CollectionEntry, type EntryDraft } from './entry-drafts'
import { EntryHistory } from '../admin/EntryHistory'
import { dateTime } from '@/lib/format'

type Busy = 'save' | 'add' | 'remove' | 'move' | 'reload'

/** A save refused for a stale version: waiting for a reload, or reloaded with the person's draft kept beside it. */
type Conflict = HeldConflict<EntryDraft>

const PANEL_ID = 'entry-fields'

/**
 * A collection: rows shared by every page that shows them, like the menu or
 * the projects. A table, because what matters about a row — shown or hidden,
 * a stale translation, unsaved — is compared across rows. A row is edited in
 * a drawer beside the table, which stays in view. Closing the drawer keeps
 * the row's edits: the table marks it, and Save is there when it opens again.
 */
export function CollectionScreen({ definition }: { definition: SerializedCollectionDefinition }) {
  const { locales, sourceLocale, refreshPlan } = useAdmin()
  const confirm = useConfirm()
  const [entries, setEntries] = useState<CollectionEntry[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [work, setWork] = useState<Work<EntryDraft>>(emptyWork)
  const [conflicts, setConflicts] = useState<Record<string, Conflict>>({})
  const [openId, setOpenId] = useState('')
  const [locale, setLocale] = useState<Locale>(sourceLocale)
  const [busy, setBusy] = useState<Busy | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [refocus, setRefocus] = useState<{ element: Element | null } | null>(null)

  const { drafts, dirty } = work
  const hasUnsaved = Object.values(dirty).some(isDirty) || Object.values(conflicts).some((c) => c.kind === 'reloaded')
  useUnsaved(hasUnsaved)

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
      setEntries(next)
      setWork((current) => mergeReloaded(current, buildEntryDrafts(next, definition, locales, sourceLocale)))
      setConflicts((current) => Object.fromEntries(Object.entries(current).filter(([id]) => next.some((e) => e.id === id))))
      // Nothing opens on its own: a drawer in front of the table on every load would hide it.
      setOpenId((current) => openAfter ?? (next.some((entry) => entry.id === current) ? current : ''))
      return true
    },
    [definition, locales, sourceLocale],
  )

  useEffect(() => {
    void load()
  }, [load])

  // The button that started a structural action was disabled while it ran,
  // which drops focus to the page. Once the render has settled, put it back.
  useEffect(() => {
    if (!refocus) return
    if (focusIsLost()) focusBack(refocus.element, mainRegion)
    setRefocus(null)
  }, [refocus])

  const open = entries?.find((entry) => entry.id === openId)
  const draft = openId ? drafts[openId] : undefined
  const mark = openId ? dirty[openId] : undefined
  const conflict = openId ? conflicts[openId] : undefined
  const localIssues = useMemo(
    () => (draft ? entryIssues(definition.key, draft.content[locale] ?? {}, draft.data) : {}),
    [definition.key, draft, locale],
  )
  const shownErrors = useMemo(() => ({ ...localIssues, ...fieldErrors }), [localIssues, fieldErrors])

  /** Read from the draft, so a row relabels itself while it is typed. */
  const title = (entry: CollectionEntry) => {
    const value = getAtPath(
      drafts[entry.id]?.content[sourceLocale] ?? entry.translations[sourceLocale]?.data ?? {},
      definition.titleField,
    )
    return String(value || 'Untitled')
  }

  function edit(part: Locale | 'own', update: (draft: EntryDraft) => EntryDraft) {
    if (!openId) return
    setWork((current) => editDraft(current, openId, part, update))
  }

  function handleChange(source: FieldSource, path: string, value: unknown) {
    if (source === 'data') {
      edit('own', (existing) => ({ ...existing, data: setAtPath(existing.data, path, value) }))
      return
    }
    edit(locale, (existing) => ({
      ...existing,
      content: { ...existing.content, [locale]: setAtPath(existing.content[locale] ?? {}, path, value) },
    }))
  }

  async function structural(
    action: Exclude<Busy, 'save' | 'reload'>,
    request: () => Promise<Response>,
    done: string,
    openAfter?: (body: ApiBody | null) => string | undefined,
  ) {
    const element = document.activeElement
    setBusy(action)
    setFeedback(null)
    const { response, body } = await send(request)
    if (!response?.ok) {
      setBusy(null)
      setFeedback({ kind: 'err', message: body?.error?.message ?? 'That did not work. Nothing changed.' })
      setRefocus({ element })
      return
    }
    const reloaded = await load(openAfter?.(body))
    setBusy(null)
    setFeedback(
      reloaded
        ? { kind: 'ok', message: done }
        : { kind: 'warn', message: `${done} The rows did not refresh, so the table may be out of date. Reload the page to see it.` },
    )
    setRefocus({ element })
    void refreshPlan()
  }

  function move(id: string, delta: number) {
    if (!entries) return
    const index = entries.findIndex((entry) => entry.id === id)
    const target = index + delta
    if (index === -1 || target < 0 || target >= entries.length) return
    const order = entries.map((entry) => entry.id)
    const [moved] = order.splice(index, 1)
    if (moved) order.splice(target, 0, moved)
    void structural(
      'move',
      () => apiFetch('/api/admin/entries/reorder', jsonInit('POST', { collection: definition.key, order })),
      'Order changed. Publish to put it live.',
    )
  }

  async function remove(entry: CollectionEntry) {
    const name = title(entry)
    const yes = await confirm({
      title: `Remove “${name}”?`,
      body: isDirty(dirty[entry.id]) || conflicts[entry.id]?.kind === 'reloaded'
        ? `It leaves ${definition.label} with the next publish, and its unsaved edits go with it.`
        : `It leaves ${definition.label} with the next publish. Its history is kept.`,
      confirmLabel: 'Remove',
      danger: true,
    })
    if (!yes) return
    void structural('remove', () => apiFetch(`/api/admin/entries/${entry.id}`, { method: 'DELETE' }), `Removed “${name}”.`)
  }

  function add() {
    void structural(
      'add',
      () => apiFetch('/api/admin/entries', jsonInit('POST', { collection: definition.key, afterId: null })),
      'Added a row. Fill it in and save.',
      (body) => body?.data?.id,
    )
  }

  const save = useCallback(async () => {
    if (!open || !draft || busy || !isDirty(mark)) return
    const id = open.id
    setBusy('save')
    setFeedback(null)
    setFieldErrors({})

    const patch = entryPatch(draft, mark, definition.form, sourceLocale)
    const { response, body } = await send(() => apiFetch(`/api/admin/entries/${id}`, jsonInit('PATCH', patch)))
    setBusy(null)

    if (isStaleVersion(response, body)) {
      setConflicts((all) => ({ ...all, [id]: refusal(all[id], draft) }))
      return
    }
    if (!response?.ok) {
      setFieldErrors(toFormErrors(body?.error?.fields, locale, 'data'))
      setFeedback({
        kind: 'err',
        message: body?.error?.message ?? 'Save failed. Your edits are still in the form.',
        details: problemLines(body?.error?.fields),
      })
      return
    }

    const version = Number(body?.data?.version)
    const slug = String(body?.data?.slug ?? patch.slug)
    setWork((current) => markSaved(current, id, (existing) => ({ ...existing, version, slug })))
    setEntries(
      (all) =>
        all?.map((entry) =>
          entry.id === id
            ? withSavedEntry(entry, { version, slug, isVisible: patch.isVisible, data: patch.data }, patch.translations, body?.data?.statuses)
            : entry,
        ) ?? all,
    )
    const saved = patch.translations.map((translation) => translation.locale)
    setFeedback({
      kind: 'ok',
      message: `Saved${saved.length ? ` in ${languageList(saved)}` : ''}. It goes live with the next publish.`,
    })
    void refreshPlan()
  }, [open, draft, busy, mark, definition.form, sourceLocale, locale, refreshPlan])

  useSaveShortcut(() => void save(), isDirty(mark) && busy === null)

  /** After a refused save: the server's row into the form, the person's draft kept beside it. */
  async function reloadRow() {
    if (!open || !draft) return
    const id = open.id
    const mine = draft
    const element = document.activeElement
    setBusy('reload')
    const response = await apiFetch(`/api/admin/entries?collection=${definition.key}`).catch(() => null)
    const body = response?.ok ? await response.json().catch(() => null) : null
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
    setEntries((all) => all?.map((entry) => (entry.id === id ? fresh : entry)) ?? all)
    setWork((current) => replaceDraft(current, id, freshDraft))
    setConflicts((all) => ({ ...all, [id]: reloaded(all[id], mine, freshDraft) }))
    setFeedback(null)
    setRefocus({ element })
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
    () =>
      conflict?.kind === 'reloaded' && draft
        ? otherLocalesWithDifferences(conflict.mine.content, draft.content, locale)
        : [],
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

  function openRow(id: string) {
    setOpenId(id)
    setFieldErrors({})
    setFeedback(null)
  }

  return (
    <>
      <ScreenBar crumbs={['Content', definition.label]}>
        <button type="button" className="btn btn-primary" onClick={add} disabled={busy !== null || !entries}>
          <PlusIcon />
          Add a row
        </button>
      </ScreenBar>
      <div className="screen">
        <ScreenHead
          title={definition.label}
          lede={definition.description}
          meta={entries && <span className="label-mono">{entries.length} {entries.length === 1 ? 'row' : 'rows'}</span>}
        />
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
            <button type="button" className="btn btn-primary" onClick={add} disabled={busy !== null}>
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
            title={title}
            onOpen={openRow}
            onMove={move}
            onRemove={(entry) => void remove(entry)}
          />
        )}
      </div>

      {open && draft && (
        <Dialog
          drawer
          title={title(open)}
          subtitle={definition.label}
          onClose={() => setOpenId('')}
          footer={
            <>
              <SaveState dirty={isDirty(mark)} saving={busy === 'save'} />
              <span className="spacer" />
              <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={busy !== null || !isDirty(mark)}>
                {busy === 'save' ? 'Saving…' : 'Save'}
              </button>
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
                  setFeedback({ kind: 'warn', message: `The form holds the text from before ${dateTime(replacedAt)}. Save to keep it.` })
                }}
                onUseOwn={(own, replacedAt) => {
                  edit('own', (existing) => ({ ...existing, ...own }))
                  setFeedback({ kind: 'warn', message: `The form holds the row as it was before ${dateTime(replacedAt)}. Save to keep it.` })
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
            {locale !== sourceLocale && !open.translations[locale] && (
              <Notice kind="warn">
                No {locale.toUpperCase()} text yet. The fields start from {sourceLocale.toUpperCase()}.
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
              <IssueNotice issues={localIssues} what="row" locale={locale} sourceLocale={sourceLocale} />
              <BlockForm
                fields={definition.form}
                content={draft.content[locale] ?? {}}
                settings={{}}
                data={draft.data}
                errors={shownErrors}
                disabled={busy !== null}
                locale={locale}
                sourceLocale={sourceLocale}
                onChange={handleChange}
              />
            </LocalePanel>
          </div>
        </Dialog>
      )}
    </>
  )
}

function EntryTable({
  entries,
  drafts,
  unsaved,
  locales,
  label,
  busy,
  title,
  onOpen,
  onMove,
  onRemove,
}: {
  entries: CollectionEntry[]
  drafts: Record<string, EntryDraft>
  unsaved: (id: string) => boolean
  locales: readonly Locale[]
  label: string
  busy: boolean
  title: (entry: CollectionEntry) => string
  onOpen: (id: string) => void
  onMove: (id: string, delta: number) => void
  onRemove: (entry: CollectionEntry) => void
}) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col" className="w-12">#</th>
            <th scope="col">{label}</th>
            <th scope="col">Slug</th>
            <th scope="col">On the site</th>
            <th scope="col">Translations</th>
            <th scope="col">
              <span className="sr-only">Order and remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, index) => {
            const row = drafts[entry.id]
            const stale = locales.filter((code) => entry.translations[code]?.status === 'stale')
            const name = title(entry)
            return (
              <tr key={entry.id}>
                <td className="mono faint">{String(index + 1).padStart(2, '0')}</td>
                <td>
                  <button type="button" className="row-link" onClick={() => onOpen(entry.id)}>
                    {name}
                  </button>
                  {unsaved(entry.id) && (
                    <span className="dot dot-warn ml-2" title="Unsaved edits">
                      <span className="sr-only">Unsaved edits</span>
                    </span>
                  )}
                </td>
                <td className="mono muted">{row?.slug ?? entry.slug}</td>
                <td>
                  <span className="inline-flex items-center gap-2" style={{ fontSize: '0.875rem' }}>
                    <span className={`dot ${row?.isVisible ? '' : 'dot-off'}`} aria-hidden="true" />
                    {row?.isVisible ? 'Shown' : 'Hidden'}
                  </span>
                </td>
                <td>
                  {stale.length > 0 ? (
                    <span className="badge badge-warn">{stale.join(', ').toUpperCase()} behind</span>
                  ) : (
                    <span className="faint" style={{ fontSize: '0.875rem' }}>
                      Up to date
                    </span>
                  )}
                </td>
                <td>
                  <span className="flex justify-end gap-1">
                    <button type="button" className="icon-btn" onClick={() => onMove(entry.id, -1)} disabled={busy || index === 0} aria-label={`Move ${name} up`}>
                      <ArrowUpIcon />
                    </button>
                    <button type="button" className="icon-btn" onClick={() => onMove(entry.id, 1)} disabled={busy || index === entries.length - 1} aria-label={`Move ${name} down`}>
                      <ArrowDownIcon />
                    </button>
                    <button type="button" className="icon-btn" onClick={() => onRemove(entry)} disabled={busy} aria-label={`Remove ${name}`}>
                      <TrashIcon />
                    </button>
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

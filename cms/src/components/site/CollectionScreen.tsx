'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Locale, SerializedCollectionDefinition } from '@norav/content-schema'
import { getAtPath, pickLocalized, setAtPath } from '@norav/content-schema'
import { toFormErrors, problemLines } from '@/lib/form-errors'
import { useAdmin, useUnsaved } from '../shell/admin-context'
import { FeedbackNotice, Notice, SaveState, type Feedback } from '../ui/feedback'
import { LocaleSwitch, ScreenBar, ScreenHead, Skeleton, useSaveShortcut } from '../ui/screen'
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from '../ui/icons'
import { Dialog } from '../ui/Dialog'
import { BlockForm, type FieldSource } from '../form/BlockForm'
import { buildEntryDrafts, type CollectionEntry, type EntryDraft } from './entry-drafts'

type Busy = 'save' | 'add' | 'remove' | 'move'

/**
 * A collection: rows shared by every page that shows them, like the menu or
 * the projects. A table, because what matters about a row — shown or hidden,
 * a stale translation, unsaved — is compared across rows. A row is edited in
 * a drawer beside the table, which stays in view.
 */
export function CollectionScreen({ definition }: { definition: SerializedCollectionDefinition }) {
  const { locales, sourceLocale, refreshPlan } = useAdmin()
  const [entries, setEntries] = useState<CollectionEntry[] | null>(null)
  const [drafts, setDrafts] = useState<Record<string, EntryDraft>>({})
  const [dirty, setDirty] = useState<Record<string, boolean>>({})
  const [openId, setOpenId] = useState('')
  const [locale, setLocale] = useState<Locale>(sourceLocale)
  const [busy, setBusy] = useState<Busy | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const hasUnsaved = Object.values(dirty).some(Boolean)
  useUnsaved(hasUnsaved)

  const load = useCallback(
    async (openAfter?: string) => {
      const response = await fetch(`/api/admin/entries?collection=${definition.key}`).catch(() => null)
      if (!response?.ok) {
        setFeedback({ kind: 'err', message: 'This collection did not load. Reload to try again.' })
        setEntries((current) => current ?? [])
        return
      }
      const body = await response.json()
      const next = body.data.entries as CollectionEntry[]
      setEntries(next)
      setDrafts(buildEntryDrafts(next, definition, locales, sourceLocale))
      setDirty({})
      // Nothing opens on its own: a drawer in front of the table on every load would hide it.
      setOpenId((current) => openAfter ?? (next.some((entry) => entry.id === current) ? current : ''))
    },
    [definition, locales, sourceLocale],
  )

  useEffect(() => {
    void load()
  }, [load])

  const open = entries?.find((entry) => entry.id === openId)
  const draft = openId ? drafts[openId] : undefined

  /** Read from the draft, so a row relabels itself while it is typed. */
  const title = (entry: CollectionEntry) => {
    const value = getAtPath(
      drafts[entry.id]?.content[sourceLocale] ?? entry.translations[sourceLocale]?.data ?? {},
      definition.titleField,
    )
    return String(value || 'Untitled')
  }

  function edit(update: (draft: EntryDraft) => EntryDraft) {
    if (!openId) return
    setDrafts((all) => {
      const existing = all[openId]
      return existing ? { ...all, [openId]: update(existing) } : all
    })
    setDirty((all) => ({ ...all, [openId]: true }))
  }

  function handleChange(source: FieldSource, path: string, value: unknown) {
    edit((existing) =>
      source === 'data'
        ? { ...existing, data: setAtPath(existing.data, path, value) }
        : { ...existing, content: { ...existing.content, [locale]: setAtPath(existing.content[locale] ?? {}, path, value) } },
    )
  }

  async function structural(action: Exclude<Busy, 'save'>, request: () => Promise<Response>, done: string, openAfter?: (body: unknown) => string | undefined) {
    if (hasUnsaved && !window.confirm('This reloads the rows, and their unsaved edits are lost. Go on?')) return
    setBusy(action)
    setFeedback(null)
    const response = await request().catch(() => null)
    const body = await response?.json().catch(() => null)
    setBusy(null)
    if (!response?.ok) {
      setFeedback({ kind: 'err', message: body?.error?.message ?? 'That did not work.' })
      return
    }
    await load(openAfter?.(body))
    setFeedback({ kind: 'ok', message: done })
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
      () =>
        fetch('/api/admin/entries/reorder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ collection: definition.key, order }),
        }),
      'Order changed. Publish to put it live.',
    )
  }

  function remove(entry: CollectionEntry) {
    if (!window.confirm(`Remove “${title(entry)}” from ${definition.label}?`)) return
    void structural('remove', () => fetch(`/api/admin/entries/${entry.id}`, { method: 'DELETE' }), `Removed “${title(entry)}”.`)
  }

  function add() {
    void structural(
      'add',
      () =>
        fetch('/api/admin/entries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ collection: definition.key, afterId: null }),
        }),
      'Added a row. Fill it in and save.',
      (body) => (body as { data?: { id?: string } })?.data?.id,
    )
  }

  const save = useCallback(async () => {
    if (!openId || !draft) return
    setBusy('save')
    setFeedback(null)
    setFieldErrors({})
    const payload = locale === sourceLocale ? draft.content[locale] : pickLocalized(definition.form, draft.content[locale])
    const response = await fetch(`/api/admin/entries/${openId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        version: draft.version,
        isVisible: draft.isVisible,
        slug: draft.slug,
        data: draft.data,
        translations: [{ locale, content: payload }],
      }),
    }).catch(() => null)
    const body = await response?.json().catch(() => null)
    setBusy(null)
    if (!response?.ok) {
      setFieldErrors(toFormErrors(body?.error?.fields, locale, 'data'))
      setFeedback({ kind: 'err', message: body?.error?.message ?? 'Save failed.', details: problemLines(body?.error?.fields) })
      return
    }
    setDrafts((all) => {
      const existing = all[openId]
      return existing ? { ...all, [openId]: { ...existing, version: body.data.version, slug: body.data.slug } } : all
    })
    setEntries((all) => all?.map((entry) => (entry.id === openId ? { ...entry, slug: body.data.slug } : entry)) ?? all)
    setDirty((all) => ({ ...all, [openId]: false }))
    setFeedback({ kind: 'ok', message: `Saved in ${locale.toUpperCase()}. It goes live with the next publish.` })
    void refreshPlan()
  }, [openId, draft, locale, sourceLocale, definition.form, refreshPlan])

  useSaveShortcut(() => void save(), Boolean(openId && dirty[openId]) && busy === null)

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
          <Skeleton lines={2} />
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
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col" className="w-12">#</th>
                  <th scope="col">{definition.label}</th>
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
                  return (
                    <tr key={entry.id}>
                      <td className="mono faint">{String(index + 1).padStart(2, '0')}</td>
                      <td>
                        <button
                          type="button"
                          className="row-link"
                          onClick={() => {
                            setOpenId(entry.id)
                            setFieldErrors({})
                            setFeedback(null)
                          }}
                        >
                          {title(entry)}
                        </button>
                        {dirty[entry.id] && <span className="dot dot-warn ml-2" title="Unsaved edits" />}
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
                          <button type="button" className="icon-btn" onClick={() => move(entry.id, -1)} disabled={busy !== null || index === 0} aria-label={`Move ${title(entry)} up`}>
                            <ArrowUpIcon />
                          </button>
                          <button type="button" className="icon-btn" onClick={() => move(entry.id, 1)} disabled={busy !== null || index === entries.length - 1} aria-label={`Move ${title(entry)} down`}>
                            <ArrowDownIcon />
                          </button>
                          <button type="button" className="icon-btn" onClick={() => remove(entry)} disabled={busy !== null} aria-label={`Remove ${title(entry)}`}>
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
        )}
      </div>

      {open && draft && (
        <Dialog
          drawer
          title={title(open)}
          subtitle={definition.label}
          onClose={() => {
            if (dirty[open.id] && !window.confirm('This row has unsaved edits. Close without saving them?')) return
            setOpenId('')
          }}
          footer={
            <>
              <SaveState dirty={Boolean(dirty[open.id])} saving={busy === 'save'} />
              <span className="spacer" />
              <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={busy !== null || !dirty[open.id]}>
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
                stale={(code) => open.translations[code]?.status === 'stale'}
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
                Shown on the site
              </label>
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
                onChange={(event) => edit((existing) => ({ ...existing, slug: event.target.value }))}
              />
            </div>
            <FeedbackNotice feedback={feedback} />
            {locale !== sourceLocale && !open.translations[locale] && (
              <Notice kind="warn">
                No {locale.toUpperCase()} text yet. The fields start from {sourceLocale.toUpperCase()}.
              </Notice>
            )}
            <BlockForm
              fields={definition.form}
              content={draft.content[locale] ?? {}}
              settings={{}}
              data={draft.data}
              errors={fieldErrors}
              disabled={busy !== null}
              locale={locale}
              sourceLocale={sourceLocale}
              onChange={handleChange}
            />
          </div>
        </Dialog>
      )}
    </>
  )
}

'use client'

import { useRef, useState } from 'react'
import type { Locale } from '@norav/content-schema'
import { apiFetch, isStaleVersion, jsonInit } from '@/lib/api-client'
import { dateTime, fileSize } from '@/lib/format'
import { toMediaRef } from '@/lib/media-refs'
import { uploadMedia } from '@/lib/upload-media'
import { useAdmin, useUnsaved } from '../shell/admin-context'
import { useConfirm, type ConfirmOptions } from '../ui/confirm'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { CopyIcon, ReplaceIcon, TrashIcon } from '../ui/icons'
import { LocalePanel, LocaleSwitch } from '../ui/screen'
import { FocalPoint } from './FocalPoint'
import { draftOf, rebaseDraft, sameDraft, type MediaDraft } from './media-draft'
import { DownloadIcon, RestoreIcon } from './media-icons'
import { MediaPicker } from './MediaPicker'
import { MediaPreview } from './MediaGrid'
import { TagInput } from './TagInput'
import { bulkActionAsking, downloadFiles, fetchMediaItem, mediaKind, mediaName, type MediaItem } from './use-media'

const places = (count: number) => `${count} ${count === 1 ? 'place' : 'places'}`
const DAY = 24 * 60 * 60 * 1000
const WORDS_PANEL_ID = 'media-words'

/** What closing the drawer, or leaving the screen, asks while words are unsaved. */
const DISCARD: ConfirmOptions = {
  title: 'Discard your changes?',
  body: 'What you changed in this file’s description hasn’t been saved.',
  confirmLabel: 'Discard',
  cancelLabel: 'Keep editing',
  danger: true,
}

/**
 * One file: what it shows and in which words, where it came from, what uses
 * it, and the things that change it. A file in the trash can only come back
 * or go for good.
 */
export function MediaDetails({
  item: initial,
  storage,
  tags: knownTags,
  trashDays,
  onClose,
  onRead,
  onSaved,
  onChanged,
  onTrashed,
}: {
  item: MediaItem
  storage: string
  tags: string[]
  trashDays: number
  onClose: () => void
  /** The file as it was just read again. */
  onRead: (item: MediaItem) => void
  /** The file as this drawer just saved it. */
  onSaved: (item: MediaItem) => void
  /** Something changed that the list should read again, with a line to say what. */
  onChanged: (message: string) => void
  onTrashed: (item: MediaItem) => void
}) {
  const { locales, sourceLocale, setUnsaved } = useAdmin()
  const confirm = useConfirm()
  const [item, setItem] = useState(initial)
  const [draft, setDraft] = useState(() => draftOf(initial))
  const [locale, setLocale] = useState<Locale>(sourceLocale)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<{ message: string; stale?: boolean } | null>(null)
  const [copied, setCopied] = useState(false)
  const [pickingPoster, setPickingPoster] = useState(false)
  const replaceRef = useRef<HTMLInputElement>(null)

  const kind = mediaKind(item)
  const inTrash = Boolean(item.deleted_at)
  const dirty = !sameDraft(draft, draftOf(item))
  useUnsaved(dirty, undefined, DISCARD)
  const used = item.usedBy ?? []
  const missingAlt = locales.filter((code) => !draft.alt[code]?.trim())
  const set = <K extends keyof MediaDraft>(key: K, value: MediaDraft[K]) => setDraft((current) => ({ ...current, [key]: value }))
  const setLocaleText = (key: 'alt' | 'caption', text: string) =>
    setDraft((current) => ({ ...current, [key]: { ...current[key], [locale]: text } }))

  async function close() {
    if (dirty && !(await confirm(DISCARD))) return
    leave(onClose)
  }

  /** The answer is in: closing may change the address, which would ask again. */
  function leave(then: () => void) {
    setUnsaved(false)
    then()
  }

  /**
   * Reads the file again, keeping what was typed and not yet saved. After a
   * replace the focal point and the poster are the new file's.
   */
  async function reloadItem({ replaced = false } = {}) {
    const read = await fetchMediaItem(item.id)
    if (!read.item) {
      setError(
        read.gone
          ? { message: 'That file is no longer in the library.' }
          : { message: 'The file did not load. What you typed is still here.', stale: true },
      )
      return
    }
    const before = draftOf(item)
    const now = draftOf(read.item)
    setItem(read.item)
    setDraft((current) => ({
      ...rebaseDraft(current, before, now),
      ...(replaced ? { focal: now.focal, posterId: now.posterId } : {}),
    }))
    setError(null)
    onRead(read.item)
  }

  async function save() {
    if (busy || !dirty) return
    setBusy(true)
    setError(null)
    const sent = draft
    const before = draftOf(item)
    const patch: Record<string, unknown> = { version: item.version }
    for (const key of Object.keys(sent) as (keyof MediaDraft)[]) {
      if (JSON.stringify(sent[key]) !== JSON.stringify(before[key])) patch[key] = sent[key]
    }
    const response = await apiFetch(`/api/admin/media/${item.id}`, jsonInit('PATCH', patch)).catch(() => null)
    const body = await response?.json().catch(() => null)
    setBusy(false)
    if (!response?.ok) {
      const field = body?.error?.fields?.[0]
      setError({
        message: field ? `${field.path}: ${field.message}` : (body?.error?.message ?? 'The description could not be saved.'),
        stale: isStaleVersion(response, body),
      })
      return
    }
    setItem(body.data)
    // Words typed while the save was on its way stay, still to be saved.
    setDraft((current) => (sameDraft(current, sent) ? draftOf(body.data) : current))
    onSaved(body.data)
  }

  async function replace(files: FileList | null) {
    const file = files?.[0]
    if (!file) return
    const ok = await confirm({
      title: `Replace ${mediaName(item)}?`,
      body: (
        <>
          <p className="m-0">
            {used.length > 0
              ? `${file.name} takes its place in the ${places(used.length)} that use it, and goes live with the next publish.`
              : `${file.name} takes its place. Nothing uses this file yet.`}
          </p>
          <p className="m-0">
            Its name, alt text, caption, source and tags stay.{' '}
            {draft.focal ? 'The focal point goes back to the centre, since the new picture may frame things differently. ' : ''}
            The old file waits in the trash for {trashDays} days.
          </p>
        </>
      ),
      confirmLabel: 'Replace',
    })
    if (!ok) return
    setBusy(true)
    setError(null)
    setProgress(0)
    const result = await uploadMedia(file, { storage, replaces: item.id, onProgress: setProgress })
    setProgress(null)
    setBusy(false)
    if (!result.ok) {
      setError({ message: result.message })
      return
    }
    await reloadItem({ replaced: true })
    const repointed = result.repointed ?? 0
    onChanged(
      used.length > 0
        ? `Replaced. ${places(used.length)} show the new file after the next publish.`
        : repointed > 0
          ? `Replaced, and ${places(repointed)} that named the old address now point at the new one.`
          : 'Replaced. Nothing uses it yet.',
    )
  }

  async function trash(force = false) {
    setBusy(true)
    setError(null)
    const response = await apiFetch(`/api/admin/media/${item.id}${force ? '?force=1' : ''}`, { method: 'DELETE' }).catch(() => null)
    const body = await response?.json().catch(() => null)
    setBusy(false)
    if (response?.status === 409 && body?.error?.code === 'in_use') {
      const ok = await confirm({
        title: 'Move a file that’s in use?',
        body: (
          <>
            <p className="m-0">Used by {used.join(', ')}.</p>
            <p className="m-0">
              The next publish stops until you restore it or choose another file in those places. Replacing it keeps them
              all.
            </p>
          </>
        ),
        confirmLabel: 'Move to trash',
        danger: true,
      })
      if (ok) await trash(true)
      return
    }
    if (!response?.ok) {
      setError({ message: body?.error?.message ?? 'That file could not be moved to the trash.' })
      return
    }
    leave(() => onTrashed(item))
  }

  async function fromTrash(action: 'restore' | 'forever') {
    if (
      action === 'forever' &&
      !(await confirm({
        title: `Delete ${mediaName(item)} for good?`,
        body: 'Its bytes leave storage as soon as no live version of the site shows it. This can’t be undone.',
        confirmLabel: 'Delete for good',
        danger: true,
      }))
    ) {
      return
    }
    setBusy(true)
    const result = await bulkActionAsking({ action, ids: [item.id] }, (message) =>
      confirm({ title: 'Drafts still use this file', body: message, confirmLabel: 'Delete for good', danger: true }),
    )
    setBusy(false)
    if (!result) return
    if (!result.ok) {
      setError({ message: result.message })
      return
    }
    onChanged(action === 'restore' ? 'Restored to the library.' : 'Deleted for good.')
    leave(onClose)
  }

  async function copy() {
    await navigator.clipboard.writeText(toMediaRef(item.id)).catch(() => undefined)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  const deletedAt = item.deleted_at ? new Date(item.deleted_at) : null
  const facts: [string, string][] = [
    ['Type', item.mime],
    ...(item.width && item.height ? ([['Dimensions', `${item.width} × ${item.height} px`]] as [string, string][]) : []),
    ...(item.size_bytes ? ([['Size', fileSize(Number(item.size_bytes))]] as [string, string][]) : []),
    ...(item.created_at ? ([['Uploaded', dateTime(item.created_at)]] as [string, string][]) : []),
    ...(deletedAt
      ? ([
          ['In the trash since', dateTime(deletedAt.toISOString())],
          ['Goes for good', dateTime(new Date(deletedAt.getTime() + trashDays * DAY).toISOString())],
        ] as [string, string][])
      : []),
  ]

  const footer = inTrash ? (
    <>
      <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void fromTrash('forever')}>
        <TrashIcon />
        Delete for good
      </button>
      <span className="spacer" />
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void fromTrash('restore')}>
        <RestoreIcon />
        Restore
      </button>
    </>
  ) : (
    <>
      <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void trash()}>
        <TrashIcon />
        <span className="hide-narrow">Move to trash</span>
        <span className="only-narrow">Trash</span>
      </button>
      <span className="spacer" />
      <button type="button" className="icon-btn" aria-label="Download" title="Download" onClick={() => void downloadFiles([item.id])}>
        <DownloadIcon />
      </button>
      <button type="button" className="btn btn-outline" aria-disabled={busy} onClick={() => !busy && replaceRef.current?.click()}>
        <ReplaceIcon />
        {progress !== null ? `${progress}%` : 'Replace'}
      </button>
      {/* aria-disabled, not disabled: a disabled button drops the focus it holds, out of the drawer. */}
      <button type="button" className="btn btn-primary" aria-disabled={busy || !dirty} onClick={() => void save()}>
        {busy && progress === null && dirty ? 'Saving…' : dirty ? 'Save' : 'Saved'}
      </button>
    </>
  )

  // The file input sits outside the drawer, so the drawer's focus starts on a control a person can use.
  return (
    <>
      <input
        ref={replaceRef}
        type="file"
        accept="image/*,application/pdf,video/mp4,video/webm"
        hidden
        onChange={(event) => {
          void replace(event.target.files)
          event.target.value = ''
        }}
      />
      <Dialog
        drawer
        title={mediaName(item)}
        subtitle={
          inTrash
            ? item.replaced_by
              ? 'An earlier version, replaced. Restoring makes it a file of its own.'
              : 'In the trash'
            : used.length
              ? `Used in ${places(used.length)}`
              : 'Not used anywhere'
        }
        onClose={() => void close()}
        footer={footer}
      >
        <div className="grid gap-6">
          {kind === 'image' && !inTrash ? (
            <FocalPoint src={item.url} value={draft.focal} onChange={(focal) => set('focal', focal)} />
          ) : (
            <div className="overflow-hidden rounded-[var(--radius-lg)] border border-tertiary-line">
              <MediaPreview item={{ ...item, poster_id: draft.posterId }} />
            </div>
          )}

          {error && (
            <Notice kind="err">
              {error.message}
              {error.stale && (
                <>
                  {' '}
                  <button type="button" className="row-link" onClick={() => void reloadItem()}>
                    Reload this file
                  </button>
                </>
              )}
            </Notice>
          )}

          {kind === 'video' && !inTrash && (
            <div className="field">
              <span className="field-label">Poster</span>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="btn btn-outline" onClick={() => setPickingPoster(true)}>
                  {draft.posterId ? 'Choose another' : 'Choose from the library'}
                </button>
                {draft.posterId && (
                  <button type="button" className="btn btn-ghost" onClick={() => set('posterId', null)}>
                    Remove
                  </button>
                )}
              </div>
              <p className="field-help">
                Shown until the video plays. Content that names this video and leaves its picture or poster empty gets it
                when published.
              </p>
            </div>
          )}

          <fieldset className="media-fieldset grid gap-4" disabled={inTrash}>
            <label className="field">
              <span className="field-label">Name</span>
              <input className="input" value={draft.name} maxLength={200} onChange={(event) => set('name', event.target.value)} />
              <span className="field-help">What the library calls it. Visitors never see it.</span>
            </label>

            <div className="grid gap-3">
              <div className="flex items-center justify-between gap-3">
                <span className="label-mono">In each language</span>
                <LocaleSwitch locales={locales} locale={locale} panelId={WORDS_PANEL_ID} onChange={setLocale} />
              </div>
              <LocalePanel id={WORDS_PANEL_ID} locale={locale} className="grid gap-3">
                {kind !== 'document' && (
                  <label className="field">
                    <span className="field-label">
                      Alt text <span className="faint mono">{locale.toUpperCase()}</span>
                    </span>
                    <textarea
                      className="input"
                      rows={2}
                      maxLength={300}
                      value={draft.alt[locale] ?? ''}
                      onChange={(event) => setLocaleText('alt', event.target.value)}
                    />
                    <span className="field-help">
                      What it shows, for someone who can’t see it. Posts use it when you insert the picture, and the publish
                      dialog asks about any picture placed without it.
                      {kind === 'image' && missingAlt.length > 0 && (
                        <> Still missing in {missingAlt.map((code) => code.toUpperCase()).join(' and ')}.</>
                      )}
                    </span>
                  </label>
                )}
                <label className="field">
                  <span className="field-label">
                    Caption <span className="faint mono">{locale.toUpperCase()}</span>
                  </span>
                  <textarea
                    className="input"
                    rows={2}
                    maxLength={500}
                    value={draft.caption[locale] ?? ''}
                    onChange={(event) => setLocaleText('caption', event.target.value)}
                  />
                </label>
              </LocalePanel>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field">
                <span className="field-label">Source</span>
                <input
                  className="input"
                  value={draft.source}
                  maxLength={500}
                  placeholder="Screenshot of the demo, or a link"
                  onChange={(event) => set('source', event.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">Licence</span>
                <input
                  className="input"
                  value={draft.licence}
                  maxLength={200}
                  placeholder="Own work, CC0…"
                  onChange={(event) => set('licence', event.target.value)}
                />
              </label>
            </div>
            <p className="field-help -mt-2">A generated image or a 3D model records both (D12).</p>

            <TagInput value={draft.tags} onChange={(tags) => set('tags', tags)} suggestions={knownTags} disabled={inTrash} />
          </fieldset>

          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-body-small">
            {facts.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="muted">{label}</dt>
                <dd className="mono m-0 text-tertiary-fg">{value}</dd>
              </div>
            ))}
          </dl>

          {!inTrash && (
            <div className="field">
              <span className="field-label">Reference</span>
              <div className="flex gap-2">
                <input className="input input-mono" readOnly value={toMediaRef(item.id)} aria-label="Reference" />
                <button type="button" className="btn btn-outline" onClick={() => void copy()}>
                  <CopyIcon />
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="field-help">
                What content stores. Publishing turns it into the file’s address, so a replaced file is followed everywhere.
              </p>
            </div>
          )}

          <div className="grid gap-2">
            <span className="field-label">Used by</span>
            {used.length === 0 ? (
              <p className="field-help">Nothing points at this file. Moving it to the trash changes nothing on the site.</p>
            ) : (
              <ul className="m-0 grid list-none gap-1.5 p-0">
                {used.map((place) => (
                  <li key={place} className="mono text-caption text-tertiary-fg">
                    {place}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {pickingPoster && (
          <MediaPicker
            accept="image"
            title="Choose a poster"
            onClose={() => setPickingPoster(false)}
            onSelect={(poster) => {
              set('posterId', poster.id)
              setPickingPoster(false)
            }}
          />
        )}
      </Dialog>
    </>
  )
}

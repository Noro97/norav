'use client'

import { useRef, useState } from 'react'
import { dateTime, fileSize } from '@/lib/format'
import { toMediaRef } from '@/lib/media-refs'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { CopyIcon, ReplaceIcon, TrashIcon } from '../ui/icons'
import { MediaPreview } from './MediaGrid'
import { mediaName, type MediaItem, type useMediaLibrary } from './use-media'

type Library = ReturnType<typeof useMediaLibrary>

/** One file: what it is, what uses it, and the two things that change it. */
export function MediaDetails({
  item,
  library,
  onClose,
  onChanged,
  onDeleted,
}: {
  item: MediaItem
  library: Library
  onClose: () => void
  onChanged: (message: string) => void
  onDeleted: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const replaceRef = useRef<HTMLInputElement>(null)
  const used = item.usedBy ?? []

  async function replace(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    setError(null)
    const { done, repointed } = await library.add([files[0]!], item.id)
    setBusy(false)
    if (done === 0) return
    onChanged(
      repointed > 0
        ? `Replaced. ${repointed} ${repointed === 1 ? 'place' : 'places'} in the content now point at the new file; publish to put it live.`
        : 'Replaced. Nothing referenced it yet.',
    )
  }

  async function remove(force = false) {
    if (!force && used.length === 0 && !window.confirm('Delete this file? This cannot be undone.')) return
    setBusy(true)
    setError(null)
    const response = await fetch(`/api/admin/media/${item.id}${force ? '?force=1' : ''}`, { method: 'DELETE' })
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      const message = body?.error?.message ?? 'That file could not be deleted.'
      setBusy(false)
      if (body?.error?.code === 'in_use' && window.confirm(`${message}\n\nDelete it anyway?`)) {
        return remove(true)
      }
      setError(message)
      return
    }
    await library.reload()
    onDeleted()
  }

  async function copy() {
    await navigator.clipboard.writeText(toMediaRef(item.id)).catch(() => undefined)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  const facts: [string, string][] = [
    ['Type', item.mime],
    ...(item.width && item.height ? ([['Size', `${item.width} × ${item.height}`]] as [string, string][]) : []),
    ...(item.size_bytes ? ([['Weight', fileSize(Number(item.size_bytes))]] as [string, string][]) : []),
    ...(item.created_at ? ([['Added', dateTime(item.created_at)]] as [string, string][]) : []),
  ]

  return (
    <Dialog
      drawer
      title={mediaName(item)}
      subtitle={used.length ? `Used in ${used.length} ${used.length === 1 ? 'place' : 'places'}` : 'Not used anywhere'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void remove()}>
            <TrashIcon />
            Delete
          </button>
          <span className="spacer" />
          <button
            type="button"
            className="btn btn-outline"
            disabled={busy || library.upload !== null}
            onClick={() => replaceRef.current?.click()}
          >
            <ReplaceIcon />
            {library.upload ? `Uploading ${library.upload.percent}%` : 'Replace'}
          </button>
        </>
      }
    >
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
      <div className="grid gap-6">
        <div className="overflow-hidden rounded-[var(--radius-lg)] border border-tertiary-line">
          <MediaPreview item={item} />
        </div>

        {(error || library.error) && <Notice kind="err">{error ?? library.error}</Notice>}

        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-body-small">
          {facts.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="muted">{label}</dt>
              <dd className="mono m-0 text-tertiary-fg">{value}</dd>
            </div>
          ))}
        </dl>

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

        <div className="grid gap-2">
          <span className="field-label">Used by</span>
          {used.length === 0 ? (
            <p className="field-help">Nothing points at this file. Deleting it changes nothing on the site.</p>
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
    </Dialog>
  )
}

'use client'

import { useState } from 'react'
import type { GalleryItem } from '@norav/content-schema'
import { mediaThumbnailSrc, toMediaRef } from '@/lib/media-refs'
import { MediaPicker } from '../media/MediaPicker'
import { useConfirm } from '../ui/confirm'
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from '../ui/icons'
import { FieldShell } from './FieldShell'
import { useRowKeys } from './RepeaterField'

const asItems = (value: unknown): GalleryItem[] =>
  Array.isArray(value)
    ? value.map((item) => {
        const row = (item ?? {}) as Partial<GalleryItem>
        return {
          image: typeof row.image === 'string' ? row.image : '',
          alt: typeof row.alt === 'string' ? row.alt : '',
          caption: typeof row.caption === 'string' ? row.caption : '',
        }
      })
    : []

/**
 * Several library pictures, each with what it shows and a caption. The files
 * and their order are shared by every language and edited in the source one;
 * the words are each language's own, so another language edits only those.
 */
export function GalleryField({
  id,
  label,
  hideLabel,
  help,
  required,
  value,
  min = 0,
  max = Infinity,
  disabled,
  structureLocked,
  lockedNote,
  errorAt,
  onChange,
}: {
  id: string
  label: string
  hideLabel?: boolean
  help?: string
  required?: boolean
  value: unknown
  min?: number
  max?: number
  disabled?: boolean
  /** Adding, removing and reordering belong to the source language. */
  structureLocked?: boolean
  lockedNote?: string
  /** What is wrong at a path under this field: '' for the list, `0.alt` for one picture's words. */
  errorAt: (path: string) => string | undefined
  onChange: (next: GalleryItem[]) => void
}) {
  const items = asItems(value)
  const [picking, setPicking] = useState<number | 'new' | null>(null)
  const confirm = useConfirm()
  const locked = disabled || structureLocked
  // Keys that follow a picture when it moves, so the button just pressed keeps focus.
  const rowKeys = useRowKeys(items.length)

  const update = (index: number, patch: Partial<GalleryItem>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)))

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return
    const next = [...items]
    const [moved] = next.splice(from, 1)
    if (moved) next.splice(to, 0, moved)
    rowKeys.move(from, to)
    onChange(next)
  }

  const remove = async (index: number) => {
    const name = items[index]?.alt || `picture ${index + 1}`
    const yes = await confirm({
      title: `Remove “${name}”?`,
      body: `It comes out of ${label} in every language. Save to keep the change.`,
      confirmLabel: 'Remove',
      danger: true,
    })
    if (!yes) return
    rowKeys.remove(index)
    onChange(items.filter((_, i) => i !== index))
  }

  return (
    <FieldShell
      id={id}
      label={label}
      hideLabel={hideLabel}
      required={required}
      help={[help, structureLocked && lockedNote].filter(Boolean).join(' ') || undefined}
      errors={[errorAt('')]}
      count={Number.isFinite(max) ? { used: items.length, max } : undefined}
      group
    >
      {items.length === 0 && <p className="field-help">No pictures yet.</p>}
      <ol className="gallery-field">
        {items.map((item, index) => {
          const thumb = mediaThumbnailSrc(item.image)
          const altError = errorAt(`${index}.alt`)
          const imageError = errorAt(`${index}.image`)
          const captionError = errorAt(`${index}.caption`)
          const key = rowKeys.keys[index] ?? `${index}`
          const errorId = (what: string) => `${id}-${key}-${what}-error`
          return (
            <li
              key={key}
              className="gallery-item"
              data-invalid={altError || imageError || captionError ? true : undefined}
            >
              <button
                type="button"
                className="gallery-thumb"
                disabled={locked}
                aria-label={`Change picture ${index + 1}`}
                onClick={() => setPicking(index)}
              >
                {thumb ? <img src={thumb} alt="" loading="lazy" /> : <span aria-hidden="true">No picture</span>}
              </button>
              <div className="grid min-w-0 gap-2">
                <label className="grid gap-1">
                  <span className="label-mono">What it shows</span>
                  <input
                    className="input"
                    type="text"
                    value={item.alt}
                    disabled={disabled}
                    aria-invalid={altError ? true : undefined}
                    aria-describedby={altError ? errorId('alt') : undefined}
                    onChange={(event) => update(index, { alt: event.target.value })}
                  />
                </label>
                <label className="grid gap-1">
                  <span className="label-mono">Caption</span>
                  <input
                    className="input"
                    type="text"
                    value={item.caption}
                    disabled={disabled}
                    aria-invalid={captionError ? true : undefined}
                    aria-describedby={captionError ? errorId('caption') : undefined}
                    onChange={(event) => update(index, { caption: event.target.value })}
                  />
                </label>
                {imageError && <p className="field-error">{imageError}</p>}
                {altError && (
                  <p className="field-error" id={errorId('alt')}>
                    {altError}
                  </p>
                )}
                {captionError && (
                  <p className="field-error" id={errorId('caption')}>
                    {captionError}
                  </p>
                )}
              </div>
              <div className="gallery-actions">
                <button
                  type="button"
                  className="icon-btn"
                  disabled={locked || index === 0}
                  aria-label={`Move picture ${index + 1} earlier`}
                  title="Earlier"
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowUpIcon />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={locked || index === items.length - 1}
                  aria-label={`Move picture ${index + 1} later`}
                  title="Later"
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowDownIcon />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={locked || items.length <= min}
                  aria-label={`Remove picture ${index + 1}`}
                  title="Remove"
                  onClick={() => void remove(index)}
                >
                  <TrashIcon />
                </button>
              </div>
            </li>
          )
        })}
      </ol>
      <div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={locked || items.length >= max}
          onClick={() => setPicking('new')}
        >
          <PlusIcon />
          Add a picture
        </button>
      </div>

      {picking !== null && (
        <MediaPicker
          accept="image"
          onClose={() => setPicking(null)}
          onSelect={(file) => {
            const image = toMediaRef(file.id)
            if (picking === 'new') onChange([...items, { image, alt: '', caption: '' }])
            else update(picking, { image })
            setPicking(null)
          }}
        />
      )}
    </FieldShell>
  )
}

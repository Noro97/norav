'use client'

import { useState } from 'react'
import type { MediaAccept } from '@norav/content-schema'
import { mediaDisplaySrc, toMediaRef } from '@/lib/media-refs'
import { MediaIcon } from '../ui/icons'
import { MediaPicker } from '../media/MediaPicker'

/**
 * An image field: what it shows, the reference it holds, and the library
 * behind a button. Choosing stores `media:<id>`; the value stays editable by
 * hand, because the images that predate the media library live in the site's
 * public folder and are referenced by path.
 */
export function MediaField({
  id,
  label,
  help,
  accept,
  value,
  disabled,
  error,
  hideLabel,
  required,
  onChange,
}: {
  id: string
  label: string
  help?: string
  accept?: MediaAccept
  value: string
  required?: boolean
  disabled?: boolean
  error?: string
  /** The panel around it already carries its name. */
  hideLabel?: boolean
  onChange: (next: string) => void
}) {
  const [picking, setPicking] = useState(false)
  const describedBy = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined

  return (
    <div className="field">
      <label className={hideLabel ? 'sr-only' : 'field-label'} htmlFor={id}>
        {label}
        {required && <span className="field-required">Required</span>}
      </label>

      <div className="media-field">
        {!value ? (
          <span className="media-field-empty" aria-hidden="true">
            <MediaIcon size={20} />
          </span>
        ) : (
          <span className="media-frame">
            {accept === 'video' ? (
              <video src={mediaDisplaySrc(value)} preload="metadata" muted playsInline />
            ) : accept === 'document' ? (
              <span className="media-field-empty" aria-hidden="true">
                PDF
              </span>
            ) : (
              <img src={mediaDisplaySrc(value)} alt="" />
            )}
          </span>
        )}
        <div className="grid min-w-0 content-start gap-2">
          <input
            id={id}
            type="text"
            className="input input-mono"
            value={value}
            placeholder={accept === 'video' ? 'No video' : accept === 'document' ? 'No document' : 'No image'}
            aria-required={required || undefined}
            spellCheck={false}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onChange={(event) => onChange(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={disabled}
              onClick={() => setPicking(true)}
            >
              {value ? 'Change' : 'Choose'}
            </button>
            {value && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={disabled} onClick={() => onChange('')}>
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {help && (
        <p id={`${id}-help`} className="field-help">
          {help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}

      {picking && (
        <MediaPicker
          accept={accept}
          onClose={() => setPicking(false)}
          onSelect={(item) => {
            // The entry, not where its bytes are today — see lib/media-refs.
            onChange(toMediaRef(item.id))
            setPicking(false)
          }}
        />
      )}
    </div>
  )
}

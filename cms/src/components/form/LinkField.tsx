'use client'

import type { LinkValue } from '@norav/content-schema'
import { FieldShell, noteId } from './FieldShell'
import { LinkTargetPicker } from './LinkTargetPicker'

/** Reads a stored link, whatever shape an older row left it in. */
export function asLink(value: unknown): LinkValue {
  if (typeof value === 'object' && value !== null) {
    const { label, href } = value as Partial<LinkValue>
    return { label: typeof label === 'string' ? label : '', href: typeof href === 'string' ? href : '' }
  }
  return { label: '', href: '' }
}

/**
 * A link's words and where it goes. The words are said in each language; the
 * address is the same page in all of them, so outside the source language it
 * is shown and not edited.
 */
export function LinkField({
  id,
  label,
  hideLabel,
  help,
  required,
  value,
  disabled,
  hrefLocked,
  lockedNote,
  errors,
  onChange,
}: {
  id: string
  label: string
  hideLabel?: boolean
  help?: string
  required?: boolean
  value: unknown
  disabled?: boolean
  /** The address is kept on the source language. */
  hrefLocked?: boolean
  lockedNote?: string
  errors: { label?: string; href?: string; whole?: string }
  onChange: (next: LinkValue) => void
}) {
  const link = asLink(value)
  const described = help || errors.label || errors.href || errors.whole ? noteId(id) : undefined
  return (
    <FieldShell
      id={id}
      label={label}
      hideLabel={hideLabel}
      required={required}
      help={help}
      errors={[errors.whole, errors.label && `Words: ${errors.label}`, errors.href && `Address: ${errors.href}`]}
      group
    >
      <div className="link-field">
        <label className="link-field-part">
          <span className="label-mono">Words</span>
          <input
            id={`${id}-label`}
            className="input"
            type="text"
            value={link.label}
            disabled={disabled}
            aria-invalid={errors.label ? true : undefined}
            aria-describedby={described}
            onChange={(event) => onChange({ ...link, label: event.target.value })}
          />
        </label>
        <div className="link-field-part">
          <label className="label-mono" htmlFor={id}>
            Goes to{hrefLocked && lockedNote ? ` · ${lockedNote}` : ''}
          </label>
          <LinkTargetPicker
            id={id}
            value={link.href}
            disabled={disabled || hrefLocked}
            invalid={Boolean(errors.href)}
            describedBy={described}
            onChange={(href) => onChange({ ...link, href })}
          />
        </div>
      </div>
    </FieldShell>
  )
}

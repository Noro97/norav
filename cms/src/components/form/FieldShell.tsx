'use client'

import type { ReactNode } from 'react'
import { CompareRow } from '../translations/SourceText'

/**
 * The frame every field shares: its name, whether it must be filled, how many
 * characters it has left, then the control, then the help and what is wrong.
 * A control of one input is labelled by `<label>`; a control of several (a
 * link's words and address, a gallery) is a `<fieldset>` named by its legend.
 */
export interface FieldShellProps {
  id: string
  label: string
  /** The panel around it already carries its name. */
  hideLabel?: boolean
  required?: boolean
  /** Characters used against the most the field takes. */
  count?: { used: number; max: number }
  help?: ReactNode
  /** What is wrong, nearest first. */
  errors?: (string | undefined | null | false)[]
  /** A control of several inputs: named by a legend, not a label. */
  group?: boolean
  /** One small action beside the name: "Copy EN". */
  action?: ReactNode
  /** A short state beside the name: "Copied from EN". */
  flag?: string
  /** Side by side: the source language's words, read-only, beside the control. */
  source?: ReactNode
  children: ReactNode
}

/** The id of the line under a field, for `aria-describedby`, when it has one. */
export const noteId = (id: string) => `${id}-note`

export function FieldShell({
  id,
  label,
  hideLabel,
  required,
  count,
  help,
  errors = [],
  group,
  action,
  flag,
  source,
  children,
}: FieldShellProps) {
  const control = source ? <CompareRow source={source}>{children}</CompareRow> : children
  const problems = errors.filter((error): error is string => Boolean(error))
  const over = count !== undefined && count.used > count.max
  const name = (
    <>
      {label}
      {required && <span className="field-required">Required</span>}
    </>
  )
  const countMark = (count || action || flag) && (
    <>
      {flag && <span className="field-flag">{flag}</span>}
      {count && (
        // The number is for the eye. A field past its limit says so in words, below.
        <span className="field-count" data-over={over || undefined} aria-hidden="true">
          {count.used}/{count.max}
        </span>
      )}
      {action}
    </>
  )
  const nameClass = hideLabel ? 'sr-only' : 'field-label'
  const notes = (help || problems.length > 0) && (
    <div id={noteId(id)} className="grid gap-1">
      {help && <p className="field-help">{help}</p>}
      {problems.map((problem) => (
        <p key={problem} className="field-error">
          {problem}
        </p>
      ))}
    </div>
  )

  if (group) {
    return (
      <fieldset className="field field-group" aria-describedby={notes ? noteId(id) : undefined}>
        <legend className="field-head">
          <span className={nameClass}>{name}</span>
          {countMark}
        </legend>
        {control}
        {notes}
      </fieldset>
    )
  }
  return (
    <div className="field">
      <span className="field-head">
        <label id={`${id}-label`} className={nameClass} htmlFor={id}>
          {name}
        </label>
        {countMark}
      </span>
      {control}
      {notes}
    </div>
  )
}

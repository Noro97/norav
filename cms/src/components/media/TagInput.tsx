'use client'

import { useId, useState, type KeyboardEvent } from 'react'
import { normalizeTag, TAG } from '@/lib/media-tags'
import { CloseIcon } from '../ui/icons'

/**
 * Tags as chips. Enter or a comma adds what's typed; Backspace in an empty
 * field takes the last one off. The library's other tags are offered as you
 * type, so one idea doesn't end up spelled three ways.
 */
export function TagInput({
  value,
  onChange,
  suggestions = [],
  label = 'Tags',
  disabled,
  max = 20,
}: {
  value: string[]
  onChange: (next: string[]) => void
  suggestions?: string[]
  label?: string
  disabled?: boolean
  max?: number
}) {
  const [draft, setDraft] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const listId = useId()
  const inputId = useId()
  const hintId = useId()

  function add(raw: string) {
    const tags = raw.split(',').map(normalizeTag).filter(Boolean)
    if (tags.length === 0) return
    const bad = tags.find((tag) => !TAG.test(tag))
    if (bad) {
      setProblem(`“${bad}” can’t be a tag: up to 40 letters, digits, spaces or dashes.`)
      return
    }
    const next = [...new Set([...value, ...tags])]
    if (next.length > max) {
      setProblem(`A file holds at most ${max} tags.`)
      return
    }
    setProblem(null)
    onChange(next)
    setDraft('')
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      add(draft)
    } else if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  const offered = suggestions.filter((tag) => !value.includes(tag))

  return (
    <div className="field">
      <label className="field-label" htmlFor={inputId}>
        {label}
      </label>
      <div className="tag-input" data-disabled={disabled || undefined}>
        {value.map((tag) => (
          <span key={tag} className="tag-chip">
            {tag}
            {!disabled && (
              <button type="button" aria-label={`Remove the tag ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))}>
                <CloseIcon size={12} />
              </button>
            )}
          </span>
        ))}
        <input
          id={inputId}
          className="tag-input-field"
          value={draft}
          disabled={disabled}
          list={listId}
          placeholder={value.length ? '' : 'portrait, case study…'}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => draft.trim() && add(draft)}
          aria-describedby={hintId}
          aria-invalid={problem ? true : undefined}
        />
        <datalist id={listId}>
          {offered.map((tag) => (
            <option key={tag} value={tag} />
          ))}
        </datalist>
      </div>
      {problem ? (
        <p id={hintId} className="field-error m-0" role="alert">
          {problem}
        </p>
      ) : (
        <p id={hintId} className="field-help m-0">
          Enter or a comma adds a tag.
        </p>
      )}
    </div>
  )
}

'use client'

import { useState, type KeyboardEvent } from 'react'
import { CloseIcon } from '../ui/icons'

const asTags = (value: unknown): string[] => (Array.isArray(value) ? value.filter((tag): tag is string => typeof tag === 'string') : [])

/**
 * Several short words. With a fixed list each is a toggle; without one, words
 * are typed and land as chips on Enter or a comma, and Backspace in the empty
 * box takes the last one back.
 */
export function TagsField({
  id,
  value,
  options,
  max,
  disabled,
  invalid,
  describedBy,
  labelledBy,
  onChange,
}: {
  id: string
  value: unknown
  options?: { value: string; label: string }[]
  max?: number
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  labelledBy?: string
  onChange: (next: string[]) => void
}) {
  const tags = asTags(value)
  const [draft, setDraft] = useState('')
  const full = max !== undefined && tags.length >= max

  if (options) {
    return (
      <div id={id} className="tag-choices" role="group" aria-labelledby={labelledBy} aria-describedby={describedBy}>
        {options.map((option) => {
          const on = tags.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              className="tag-choice"
              aria-pressed={on}
              disabled={disabled || (!on && full)}
              onClick={() => onChange(on ? tags.filter((tag) => tag !== option.value) : [...tags, option.value])}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    )
  }

  const add = () => {
    const word = draft.trim().replace(/,+$/, '').trim()
    setDraft('')
    if (!word || tags.includes(word) || full) return
    onChange([...tags, word])
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      add()
    } else if (event.key === 'Backspace' && draft === '' && tags.length > 0) {
      onChange(tags.slice(0, -1))
    }
  }

  return (
    <div className="tags-field input" data-invalid={invalid || undefined}>
      {tags.map((tag) => (
        <span key={tag} className="tag-chip">
          {tag}
          <button
            type="button"
            className="tag-remove"
            aria-label={`Remove ${tag}`}
            disabled={disabled}
            onClick={() => onChange(tags.filter((each) => each !== tag))}
          >
            <CloseIcon size={12} />
          </button>
        </span>
      ))}
      <input
        id={id}
        type="text"
        className="tags-input"
        value={draft}
        placeholder={full ? 'Full' : tags.length ? 'Another…' : 'Type a word, then Enter'}
        disabled={disabled}
        // Full takes no more words, and stays focused so Backspace can still take the last one off.
        readOnly={full}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={add}
      />
    </div>
  )
}

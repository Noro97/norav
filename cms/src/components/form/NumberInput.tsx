'use client'

import { useState, type InputHTMLAttributes } from 'react'

/** What may stand in the box while a number is being typed: `-`, `1.`, `.5`, nothing. */
const PARTIAL = /^-?\d*(?:[.,]\d*)?$/
const COMPLETE = /^-?(?:\d+(?:\.\d*)?|\.\d+)$/

/**
 * The number a text means: `undefined` for an empty box (the field has no
 * value), `null` for text that isn't a number yet, like `-` or `.`.
 */
export function parseNumber(text: string): number | undefined | null {
  const trimmed = text.trim().replace(',', '.')
  if (trimmed === '') return undefined
  if (!COMPLETE.test(trimmed)) return null
  const number = Number(trimmed)
  return Number.isFinite(number) ? number : null
}

const toText = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? String(value) : '')

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>

/**
 * A number field that lets you type one. The box keeps your text while you
 * type — a minus sign, a trailing point, a cleared field — and the form gets
 * a number whenever the text is one, `undefined` when it is empty, and never
 * `NaN`. On blur the box settles to the number it holds.
 */
export function NumberInput({
  value,
  onCommit,
  ...input
}: InputProps & { value: unknown; onCommit: (next: number | undefined) => void }) {
  const [text, setText] = useState(() => toText(value))
  const [typing, setTyping] = useState(false)

  return (
    <input
      {...input}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={typing ? text : toText(value)}
      onFocus={(event) => {
        setText(toText(value))
        setTyping(true)
        input.onFocus?.(event)
      }}
      onChange={(event) => {
        const next = event.target.value
        if (!PARTIAL.test(next.trim())) return
        setText(next)
        const parsed = parseNumber(next)
        if (parsed !== null && parsed !== value) onCommit(parsed)
      }}
      onBlur={(event) => {
        setTyping(false)
        const parsed = parseNumber(text)
        if (parsed !== null && parsed !== value) onCommit(parsed)
        input.onBlur?.(event)
      }}
    />
  )
}

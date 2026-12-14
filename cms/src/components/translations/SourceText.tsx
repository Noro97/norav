'use client'

import type { ReactNode } from 'react'
import { richTextToPlain } from '@norav/content-schema'
import { paragraphsOf } from '@/lib/plain-text'
import { wordDiff } from './word-diff'

/**
 * The source language's words for one field, read-only, beside the field that
 * translates them. Where English changed since the translation was last
 * reviewed, the words added and taken out are marked.
 */
export function SourceText({
  value,
  before,
  locale,
  rich,
  html,
  label,
}: {
  value: unknown
  /** What English said at the last review; undefined when nothing is compared. */
  before?: unknown
  locale: string
  /** Rich text, compared and shown as its words. */
  rich?: boolean
  /** A post's HTML body, shown as its paragraphs. */
  html?: boolean
  /** Names the field for a screen reader, where the column's own label is far away. */
  label?: string
}) {
  const format = html ? 'html' : rich ? 'rich' : 'plain'
  const text = asText(value, format)
  const was = before === undefined ? undefined : asText(before, format)
  const changed = was !== undefined && was !== text
  const parts = changed ? wordDiff(was, text) : null

  return (
    <div className="source-text" data-changed={changed || undefined}>
      <div className="source-text-head">
        <span className="label-mono" aria-hidden={label ? true : undefined}>
          {locale.toUpperCase()}
        </span>
        {label && <span className="sr-only">{`${label}, in ${locale.toUpperCase()}`}</span>}
        {changed && <span className="field-flag">Changed since review</span>}
      </div>
      <div className="source-text-body" lang={locale}>
        {parts
          ? parts.map((part, index) => <Part key={index} kind={part.kind} text={part.text} />)
          : text || <span className="faint">Empty</span>}
      </div>
    </div>
  )
}

/** Most screen readers say nothing for ins and del, so each says what it is. */
function Part({ kind, text }: { kind: 'same' | 'added' | 'removed'; text: string }): ReactNode {
  if (kind === 'added') {
    return (
      <ins>
        <span className="sr-only">[added: </span>
        {text}
        <span className="sr-only">] </span>
      </ins>
    )
  }
  if (kind === 'removed') {
    return (
      <del>
        <span className="sr-only">[removed: </span>
        {text}
        <span className="sr-only">] </span>
      </del>
    )
  }
  return text
}

function asText(value: unknown, format: 'plain' | 'rich' | 'html'): string {
  if (typeof value !== 'string') return ''
  if (format === 'html') return paragraphsOf(value)
  return format === 'rich' ? richTextToPlain(value) : value
}

/** A translated field beside its source: two columns where there is room, the source first. */
export function CompareRow({ source, children }: { source: ReactNode; children: ReactNode }) {
  return (
    <div className="compare-row">
      {source}
      <div className="compare-target">{children}</div>
    </div>
  )
}

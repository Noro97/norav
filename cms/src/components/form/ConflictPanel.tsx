'use client'

import { useEffect, useRef } from 'react'
import { displayValue } from '@/lib/draft-diff'
import { languageList } from '@/lib/page-drafts'
import { Notice } from '../ui/feedback'
import { Panel } from './BlockForm'

/**
 * A save refused because someone saved the same thing first. The edits stay
 * in the form, and the one way forward is right here: read the saved version.
 */
export function ConflictNotice({
  what,
  busy,
  onReload,
}: {
  /** "section", "row", "post", "profile". */
  what: string
  busy?: boolean
  onReload: () => void
}) {
  return (
    <Notice kind="warn" role="alert">
      <p className="m-0">
        This {what} was saved somewhere else after you opened it, so your save was refused. Your edits are still in
        the form. Reload to see the saved version; your text stays beside it to copy across.
      </p>
      <button type="button" className="btn btn-outline btn-sm mt-3" onClick={onReload} disabled={busy}>
        {busy ? 'Reloading…' : `Reload this ${what}`}
      </button>
    </Notice>
  )
}

export interface ConflictLine {
  key: string
  label: string
  mine: unknown
}

/**
 * After the reload: the form holds the saved version, and this lists what the
 * person had typed that differs from it. "Use mine" puts a value back in the
 * form; the text is selectable, for taking part of it.
 */
export function ConflictPanel({
  lines,
  elsewhere = [],
  onUse,
  onDismiss,
}: {
  lines: ConflictLine[]
  /** Other languages that still hold text of the person's to bring back. */
  elsewhere?: string[]
  onUse: (key: string) => void
  onDismiss: () => void
}) {
  const pending = lines.length > 0 || elsewhere.length > 0
  const listRef = useRef<HTMLUListElement>(null)
  const dismissRef = useRef<HTMLButtonElement>(null)
  const usedAt = useRef<number | null>(null)

  // "Use mine" takes its own line away; focus goes to the next one, or to
  // the panel's button once none is left, instead of falling to the page.
  useEffect(() => {
    if (usedAt.current === null) return
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? []
    const next = buttons[Math.min(usedAt.current, buttons.length - 1)] ?? dismissRef.current
    usedAt.current = null
    next?.focus()
  }, [lines])

  return (
    <Panel
      title="Your unsaved text"
      help={conflictHelp(lines.length > 0, elsewhere)}
      aside={
        <button ref={dismissRef} type="button" className="btn btn-ghost btn-sm flex-none" onClick={onDismiss}>
          {pending ? 'Discard my text' : 'Close'}
        </button>
      }
    >
      {lines.length > 0 && (
        <ul ref={listRef} className="conflict-list">
          {lines.map((line, index) => (
            <li key={line.key} className="conflict-item">
              <span className="label-mono">{line.label}</span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  usedAt.current = index
                  onUse(line.key)
                }}
              >
                Use mine
              </button>
              <p className="conflict-value">{displayValue(line.mine)}</p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function conflictHelp(hasLines: boolean, elsewhere: string[]): string {
  if (hasLines) return 'The form now holds the saved version. Bring back what you need, then save.'
  if (elsewhere.length > 0) {
    return `Nothing left to bring back in this language. Your text in ${languageList(elsewhere)} is still on its tab.`
  }
  return 'Everything you had typed is back in the form, or matches the saved version.'
}

'use client'

import { useState } from 'react'
import type { Locale } from '@norav/content-schema'
import { shortDate } from '@/lib/format'
import type { TranslationCell } from '@/lib/translation-state'
import { useToast } from '../ui/toast'
import { CheckIcon } from '../ui/icons'
import type { ReviewState } from './use-review'

/** "3 changes", "1 change". */
export const changesLabel = (count: number) => `${count} ${count === 1 ? 'change' : 'changes'}`
const fieldsLabel = (count: number) => `${count} ${count === 1 ? 'field' : 'fields'}`

/** A cell's state in a few words, the same on the Translations screen and in an editor. */
export function stateLabel(cell: TranslationCell, sourceLocale: Locale): { text: string; tone: 'danger' | 'warn' | 'live' } {
  const source = sourceLocale.toUpperCase()
  if (cell.state === 'stale') {
    return { text: cell.changeCount > 0 ? `Behind ${source} · ${changesLabel(cell.changeCount)}` : `Behind ${source}`, tone: 'warn' }
  }
  if (cell.state === 'missing') {
    return {
      text: cell.untranslated >= cell.fields ? 'Missing' : `${fieldsLabel(cell.untranslated)} missing`,
      tone: 'danger',
    }
  }
  return { text: 'Ready', tone: 'live' }
}

export function StateBadge({ cell, sourceLocale }: { cell: TranslationCell; sourceLocale: Locale }) {
  const { text, tone } = stateLabel(cell, sourceLocale)
  return <span className={`badge badge-${tone}`}>{text}</span>
}

/**
 * What an editor shows above a translation: whether it is beside its source,
 * how far behind it is, and the way to mark it reviewed. Unsaved edits are
 * saved first, so what is marked is what the server holds.
 */
export function ReviewBar({
  state,
  locale,
  sourceLocale,
  sideBySide,
  onSideBySide,
  busy,
  flush,
  onReviewed,
}: {
  state: ReviewState
  locale: Locale
  sourceLocale: Locale
  sideBySide: boolean
  onSideBySide: (on: boolean) => void
  busy?: boolean
  /** Saves what is typed; resolves false when something stayed unsaved. */
  flush?: () => Promise<boolean>
  /** After the server marked it reviewed: the editor's own stale marks follow. */
  onReviewed?: () => void
}) {
  const toast = useToast()
  const [pending, setPending] = useState(false)
  const cell = state.review?.cell
  const here = locale.toUpperCase()
  const nothing = !cell || (cell.fields > 0 && cell.untranslated >= cell.fields)
  const reviewed = cell?.state === 'ready'

  async function mark() {
    if (flush && !(await flush())) {
      toast.show({ kind: 'err', message: 'Your edits did not save, so nothing was marked. Save, then try again.' })
      return
    }
    const outcome = await state.markReviewed()
    if (!outcome.ok) {
      toast.show({ kind: 'err', message: outcome.message ?? 'It was not marked reviewed.' })
      return
    }
    onReviewed?.()
    toast.show({ kind: 'ok', message: `The ${here} text is marked reviewed.` })
  }

  // From the click, through the save before it: a second click would mark twice.
  async function markOnce() {
    if (pending) return
    setPending(true)
    try {
      await mark()
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="review-bar" role="group" aria-label={`${here} translation`}>
      <label className="switch">
        <input type="checkbox" role="switch" checked={sideBySide} onChange={(event) => onSideBySide(event.target.checked)} />
        Side by side
      </label>
      {cell && <StateBadge cell={cell} sourceLocale={sourceLocale} />}
      {cell?.state === 'ready' && cell.reviewedAt && <span className="label-mono faint">Reviewed {shortDate(cell.reviewedAt)}</span>}
      {state.failed && <span className="faint">Its review status did not load.</span>}
      <span className="spacer" />
      <button
        type="button"
        className="btn btn-outline btn-sm"
        onClick={() => void markOnce()}
        disabled={busy || pending || !cell || nothing || reviewed}
        title={
          nothing
            ? `There is no ${here} text to review yet. Write or copy it first.`
            : reviewed
              ? `The ${here} text is in step with ${sourceLocale.toUpperCase()}.`
              : `Says the ${here} text is in step with ${sourceLocale.toUpperCase()} as it is now`
        }
      >
        <CheckIcon />
        {pending ? 'Marking…' : 'Mark as reviewed'}
      </button>
      {cell?.state === 'stale' && !sideBySide && cell.changes.length > 0 && <ChangeList cell={cell} sourceLocale={sourceLocale} />}
    </div>
  )
}

/** What English changed, as a list: for when the fields aren't beside it. */
export function ChangeList({ cell, sourceLocale }: { cell: TranslationCell; sourceLocale: Locale }) {
  const source = sourceLocale.toUpperCase()
  return (
    <details className="review-changes">
      <summary>
        What changed in {source}
        {cell.since === 'live' ? ' since the live version' : ' since the last review'}
      </summary>
      <ul className="change-lines">
        {cell.changes.map((change) => (
          <li key={change.path} className="change-line">
            <span className="mono faint">{change.label ?? change.path}</span>
            {change.before && <span className="change-before">{change.before}</span>}
            <span className="change-after">{change.after}</span>
          </li>
        ))}
        {cell.changeCount > cell.changes.length && (
          <li className="faint">and {changesLabel(cell.changeCount - cell.changes.length)} more</li>
        )}
      </ul>
    </details>
  )
}

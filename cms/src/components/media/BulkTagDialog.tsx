'use client'

import { useState } from 'react'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { TagInput } from './TagInput'
import type { MediaItem } from './use-media'

/** Tags to add to every ticked file, and tags some of them have to take off. */
export function BulkTagDialog({
  items,
  suggestions,
  onApply,
  onClose,
}: {
  items: MediaItem[]
  suggestions: string[]
  onApply: (add: string[], remove: string[]) => Promise<string | null>
  onClose: () => void
}) {
  const [add, setAdd] = useState<string[]>([])
  const [remove, setRemove] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const present = [...new Set(items.flatMap((item) => item.tags ?? []))].sort()
  const count = (tag: string) => items.filter((item) => item.tags?.includes(tag)).length

  async function apply() {
    setBusy(true)
    setError(await onApply(add, remove))
    setBusy(false)
  }

  return (
    <Dialog
      title={`Tag ${items.length} ${items.length === 1 ? 'file' : 'files'}`}
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || (add.length === 0 && remove.length === 0)}
            onClick={() => void apply()}
          >
            {busy ? 'Saving…' : 'Apply'}
          </button>
        </>
      }
    >
      <div className="grid gap-5">
        {error && <Notice kind="err">{error}</Notice>}
        <TagInput label="Add to each" value={add} onChange={setAdd} suggestions={suggestions} />
        {present.length > 0 && (
          <fieldset className="media-fieldset grid gap-2">
            <legend className="field-label mb-2">Take off</legend>
            <div className="flex flex-wrap gap-2">
              {present.map((tag) => {
                const on = remove.includes(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    className="tag-chip tag-toggle"
                    aria-pressed={on}
                    onClick={() => setRemove(on ? remove.filter((t) => t !== tag) : [...remove, tag])}
                  >
                    {tag}
                    <span className="mono faint">{count(tag)}</span>
                  </button>
                )
              })}
            </div>
            <p className="field-help m-0">The number is how many of the ticked files have it.</p>
          </fieldset>
        )}
      </div>
    </Dialog>
  )
}

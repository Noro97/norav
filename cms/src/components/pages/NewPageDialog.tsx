'use client'

import { useState } from 'react'
import { SLUG } from '@/lib/pages'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'

export function NewPageDialog({
  onCreate,
  onClose,
}: {
  /** Resolves to an error message, or null once the page exists. */
  onCreate: (slug: string) => Promise<string | null>
  onClose: () => void
}) {
  const [slug, setSlug] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const valid = SLUG.test(slug)

  async function create() {
    setBusy(true)
    setError(null)
    const problem = await onCreate(slug)
    setBusy(false)
    if (problem) setError(problem)
  }

  return (
    <Dialog
      title="New page"
      subtitle="It starts empty. Add sections to it, or move them here from another page."
      onClose={onClose}
      dirty={slug !== ''}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void create()}
            disabled={!valid || busy}
          >
            {busy ? 'Creating…' : 'Create page'}
          </button>
        </>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (valid) void create()
        }}
      >
        {error && <Notice kind="err">{error}</Notice>}
        <div className="field">
          <label className="field-label" htmlFor="new-page-slug">
            Address
          </label>
          <div className="flex items-center gap-2">
            <span className="mono muted">/</span>
            <input
              id="new-page-slug"
              className="input input-mono"
              value={slug}
              placeholder="work/new-case-study"
              spellCheck={false}
              autoCapitalize="none"
              onChange={(event) => setSlug(event.target.value)}
            />
          </div>
          <p className={slug && !valid ? 'field-error' : 'field-help'}>
            {slug && !valid ? 'Lowercase words, separated by - and /.' : slug ? `The site will serve it at /${slug}` : 'Lowercase words, separated by - and /.'}
          </p>
        </div>
      </form>
    </Dialog>
  )
}

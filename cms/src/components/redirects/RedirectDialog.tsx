'use client'

import { useState } from 'react'
import { apiFetch, jsonInit, send } from '@/lib/api-client'
import type { ListedRedirect } from '@/lib/redirects'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'

type FieldErrors = Partial<Record<'from' | 'to' | 'note', string>>

const KINDS = [
  { permanent: true, label: 'Permanent', help: 'The address moved for good: search moves its listing to the new one.' },
  { permanent: false, label: 'Temporary', help: 'The address will come back: search keeps listing the old one.' },
]

/** Adds a redirect, or changes one. What the server refuses comes back field by field. */
export function RedirectDialog({
  redirect,
  onClose,
  onSaved,
}: {
  /** The redirect to change; null for a new one. */
  redirect: ListedRedirect | null
  onClose: () => void
  /** `followed`: other redirects that led to its address and now go where it goes. */
  onSaved: (redirect: ListedRedirect, followed: number) => void
}) {
  const [from, setFrom] = useState(redirect?.from ?? '')
  const [to, setTo] = useState(redirect?.to ?? '')
  const [permanent, setPermanent] = useState(redirect?.permanent ?? true)
  const [note, setNote] = useState(redirect?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [error, setError] = useState<string | null>(null)
  const dirty =
    from !== (redirect?.from ?? '') ||
    to !== (redirect?.to ?? '') ||
    permanent !== (redirect?.permanent ?? true) ||
    note !== (redirect?.note ?? '')

  async function save() {
    setBusy(true)
    setErrors({})
    setError(null)
    const url = redirect ? `/api/admin/redirects/${redirect.id}` : '/api/admin/redirects'
    const { response, body } = await send(() =>
      apiFetch(url, jsonInit(redirect ? 'PATCH' : 'POST', { from, to, permanent, note })),
    )
    setBusy(false)
    if (!response?.ok) {
      const fields: { path: string; message: string }[] = body?.error?.fields ?? []
      const known = Object.fromEntries(fields.filter((field) => ['from', 'to', 'note'].includes(field.path)).map((field) => [field.path, field.message]))
      setErrors(known)
      const rest = fields.filter((field) => !(field.path in known)).map((field) => field.message)
      if (rest.length > 0 || fields.length === 0) setError(rest.join(' ') || body?.error?.message || 'That did not work.')
      return
    }
    const data = body?.data as { redirect: ListedRedirect; followed?: number }
    onSaved(data.redirect, data.followed ?? 0)
  }

  return (
    <Dialog
      title={redirect ? 'Edit redirect' : 'Add redirect'}
      subtitle="It works in both languages: /old sends /ru/old to the Russian of where it goes."
      onClose={onClose}
      dirty={dirty}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={busy || !from.trim() || !to.trim()}>
            {busy ? 'Saving…' : redirect ? 'Save' : 'Add redirect'}
          </button>
        </>
      }
    >
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          if (from.trim() && to.trim()) void save()
        }}
      >
        {error && <Notice kind="err">{error}</Notice>}
        <div className="redirect-form">
          <div className="field">
            <label className="field-label" htmlFor="redirect-from">
              From
            </label>
            <input
              id="redirect-from"
              className="input input-mono"
              value={from}
              placeholder="/old-address"
              spellCheck={false}
              autoCapitalize="none"
              maxLength={300}
              aria-invalid={errors.from ? true : undefined}
              aria-describedby="redirect-from-note"
              onChange={(event) => setFrom(event.target.value)}
              disabled={busy}
            />
            <p id="redirect-from-note" className={errors.from ? 'field-error' : 'field-help'}>
              {errors.from ?? 'An address nothing on the site answers any more.'}
            </p>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="redirect-to">
              To
            </label>
            <input
              id="redirect-to"
              className="input input-mono"
              value={to}
              placeholder="/work or https://…"
              spellCheck={false}
              autoCapitalize="none"
              maxLength={500}
              aria-invalid={errors.to ? true : undefined}
              aria-describedby="redirect-to-note"
              onChange={(event) => setTo(event.target.value)}
              disabled={busy}
            />
            <p id="redirect-to-note" className={errors.to ? 'field-error' : 'field-help'}>
              {errors.to ?? 'A published page or post of the site, or an https address.'}
            </p>
          </div>
        </div>

        <div className="field">
          <span className="field-label" id="redirect-kind">
            Kind
          </span>
          <div className="segmented" role="radiogroup" aria-labelledby="redirect-kind">
            {KINDS.map((kind) => (
              <button
                key={kind.label}
                type="button"
                role="radio"
                aria-checked={permanent === kind.permanent}
                aria-selected={permanent === kind.permanent}
                onClick={() => setPermanent(kind.permanent)}
                disabled={busy}
              >
                {kind.label}
              </button>
            ))}
          </div>
          <p className="field-help">{KINDS.find((kind) => kind.permanent === permanent)?.help}</p>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="redirect-note">
            Note
          </label>
          <input
            id="redirect-note"
            className="input"
            value={note}
            maxLength={300}
            placeholder="Why it is here, for later"
            aria-invalid={errors.note ? true : undefined}
            aria-describedby="redirect-note-note"
            onChange={(event) => setNote(event.target.value)}
            disabled={busy}
          />
          <p id="redirect-note-note" className={errors.note ? 'field-error' : 'field-help'}>
            {errors.note ?? 'Only the admin shows it.'}
          </p>
        </div>
      </form>
    </Dialog>
  )
}

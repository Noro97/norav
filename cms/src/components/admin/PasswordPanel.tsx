'use client'

import { useState } from 'react'
import { count } from '@/lib/format'
import { Notice } from '../ui/feedback'
import { send } from './account-api'

interface Props {
  email: string
  minLength: number
  /** After a change: the session list has fewer rows now. */
  onChanged: () => void
}

/** The current password and a new one, twice. Every other session ends. */
export function PasswordPanel({ email, minLength, onChanged }: Props) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [result, setResult] = useState<{ kind: 'ok' | 'err'; message: string } | null>(null)

  const mismatch = again.length > 0 && again !== next
  const short = next.length > 0 && next.length < minLength
  const ready = current.length > 0 && next.length >= minLength && again === next

  async function submit() {
    setBusy(true)
    setResult(null)
    const outcome = await send<{ signedOut: number }>('/api/admin/account/password', 'POST', {
      currentPassword: current,
      newPassword: next,
    })
    setBusy(false)
    if (!outcome.ok) {
      setFields(outcome.fields)
      setResult({ kind: 'err', message: outcome.message })
      return
    }
    setFields({})
    setCurrent('')
    setNext('')
    setAgain('')
    const ended = outcome.data.signedOut
    setResult({
      kind: 'ok',
      message: ended > 0 ? `Password changed. ${count(ended, 'other session')} signed out.` : 'Password changed.',
    })
    onChanged()
  }

  return (
    <section className="panel" aria-labelledby="password-title">
      <div className="panel-head">
        <h2 className="panel-title" id="password-title">
          Password
        </h2>
      </div>
      <form
        className="panel-body"
        onSubmit={(event) => {
          event.preventDefault()
          if (ready) void submit()
        }}
      >
        <p className="m-0 muted">Changing it signs out every other browser. This one stays signed in.</p>
        {result && <Notice kind={result.kind}>{result.message}</Notice>}
        {/* For password managers: which account these fields belong to. */}
        <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
        <div className="field">
          <label className="field-label" htmlFor="current-password">
            Current password
          </label>
          <input
            id="current-password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            aria-invalid={Boolean(fields.currentPassword)}
            aria-describedby={fields.currentPassword ? 'current-password-error' : undefined}
            required
          />
          {fields.currentPassword && (
            <p className="field-error" id="current-password-error">
              {fields.currentPassword}
            </p>
          )}
        </div>
        <div className="field-grid">
          <div className="field">
            <label className="field-label" htmlFor="new-password">
              New password
            </label>
            <input
              id="new-password"
              className="input"
              type="password"
              autoComplete="new-password"
              minLength={minLength}
              value={next}
              onChange={(event) => setNext(event.target.value)}
              aria-invalid={short || Boolean(fields.newPassword)}
              aria-describedby="new-password-help"
              required
            />
            <p className={short || fields.newPassword ? 'field-error' : 'field-help'} id="new-password-help">
              {fields.newPassword ?? `At least ${minLength} characters.`}
            </p>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="new-password-again">
              New password again
            </label>
            <input
              id="new-password-again"
              className="input"
              type="password"
              autoComplete="new-password"
              value={again}
              onChange={(event) => setAgain(event.target.value)}
              aria-invalid={mismatch}
              aria-describedby={mismatch ? 'new-password-again-error' : undefined}
              required
            />
            {mismatch && (
              <p className="field-error" id="new-password-again-error">
                The two don’t match.
              </p>
            )}
          </div>
        </div>
        <div>
          <button type="submit" className="btn btn-primary" disabled={!ready || busy}>
            {busy ? 'Changing…' : 'Change password'}
          </button>
        </div>
      </form>
    </section>
  )
}

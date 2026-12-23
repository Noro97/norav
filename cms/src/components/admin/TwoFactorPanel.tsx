'use client'

import { useEffect, useRef, useState } from 'react'
import { count, dateTime } from '@/lib/format'
import { Notice } from '../ui/feedback'
import { useUnsaved } from '../shell/admin-context'
import type { ConfirmOptions } from '../ui/confirm-context'
import { send, type AccountData } from './account-api'
import { QrCode } from './QrCode'
import { RecoveryCodes } from './RecoveryCodes'

type Step =
  | { kind: 'idle' }
  | { kind: 'begin' }
  | { kind: 'scan'; secret: string; uri: string }
  | { kind: 'codes'; codes: string[]; fresh: boolean }
  | { kind: 'disable' }
  | { kind: 'regenerate' }

const LEAVE_CODES: ConfirmOptions = {
  title: 'Leave without the recovery codes?',
  body: 'They are shown only now, and nothing keeps them. If you haven’t saved them, stay and copy or download them first.',
  confirmLabel: 'Leave',
  cancelLabel: 'Stay',
  danger: true,
}

interface Props {
  email: string
  status: AccountData['twoFactor']
  onChanged: () => void
}

interface Failure {
  message: string
  fields: Record<string, string>
}

/** Groups of four, the way authenticator apps show a secret to type. */
const grouped = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret

/** The first field a step asks for, or for the codes step its notice, so focus follows the step. */
function focusStart(body: HTMLElement | null, kind: Step['kind']) {
  if (!body) return
  const target =
    kind === 'idle'
      ? body.querySelector<HTMLElement>('button:not([disabled])')
      : body.querySelector<HTMLElement>('[data-focus-start], input:not([hidden]):not([readonly])')
  target?.focus()
}

/**
 * Two-factor sign-in: set up with an app and one code, ten recovery codes
 * shown once, new ones on request, and off again with the password and a code.
 */
export function TwoFactorPanel({ email, status, onChanged }: Props) {
  const [step, setStep] = useState<Step>({ kind: 'idle' })
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [useRecovery, setUseRecovery] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Failure | null>(null)
  const body = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  // Leaving while the codes are on screen loses them for good.
  useUnsaved(step.kind === 'codes', undefined, LEAVE_CODES)

  useEffect(() => {
    // Not on first render: the screen opening shouldn't pull focus here.
    if (!moved.current) return
    focusStart(body.current, step.kind)
  }, [step.kind])

  const reset = (next: Step = { kind: 'idle' }) => {
    moved.current = true
    setStep(next)
    setPassword('')
    setCode('')
    setUseRecovery(false)
    setError(null)
  }

  const clearField = (name: string) =>
    setError((current) => (current?.fields[name] ? { ...current, fields: { ...current.fields, [name]: '' } } : current))

  async function run<T>(request: Record<string, unknown>, done: (data: T) => void) {
    setBusy(true)
    setError(null)
    const outcome = await send<T>('/api/admin/account/two-factor', 'POST', request)
    setBusy(false)
    if (!outcome.ok) {
      setError({ message: outcome.message, fields: outcome.fields })
      return
    }
    done(outcome.data)
  }

  const secondFactor = () => (useRecovery ? { recoveryCode: code } : { code })
  const begin = () => run<{ secret: string; uri: string }>({ action: 'begin', password }, (data) => reset({ kind: 'scan', ...data }))
  const confirm = () =>
    run<{ recoveryCodes: string[] }>({ action: 'confirm', code }, (data) => {
      reset({ kind: 'codes', codes: data.recoveryCodes, fresh: true })
      onChanged()
    })
  const cancel = () =>
    run({ action: 'cancel' }, () => {
      reset()
      onChanged()
    })
  const disable = () =>
    run({ action: 'disable', password, ...secondFactor() }, () => {
      reset()
      onChanged()
    })
  const regenerate = () =>
    run<{ recoveryCodes: string[] }>({ action: 'recovery-codes', password, ...secondFactor() }, (data) => {
      reset({ kind: 'codes', codes: data.recoveryCodes, fresh: false })
      onChanged()
    })

  const keyMissing = status.keyProblem !== null
  const passwordError = error?.fields.password
  const codeError = error?.fields.code || error?.fields.recoveryCode

  const passwordField = (id: string) => (
    <div className="field">
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
      <label className="field-label" htmlFor={id}>
        Current password
      </label>
      <input
        id={id}
        className="input"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => {
          setPassword(event.target.value)
          clearField('password')
        }}
        aria-invalid={Boolean(passwordError)}
        aria-describedby={passwordError ? `${id}-error` : undefined}
        required
      />
      {passwordError && (
        <p className="field-error" id={`${id}-error`}>
          {passwordError}
        </p>
      )}
    </div>
  )

  const codeField = (id: string, label: string, recovery = false) => (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input input-mono code-input"
        inputMode={recovery ? 'text' : 'numeric'}
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        pattern={recovery ? undefined : '[0-9 ]*'}
        maxLength={recovery ? 24 : 8}
        value={code}
        onChange={(event) => {
          setCode(event.target.value)
          clearField(recovery ? 'recoveryCode' : 'code')
        }}
        aria-invalid={Boolean(codeError)}
        aria-describedby={codeError ? `${id}-error` : undefined}
        required
      />
      {codeError && (
        <p className="field-error" id={`${id}-error`}>
          {codeError}
        </p>
      )}
    </div>
  )

  /** A code from the app, or a recovery code behind a switch that moves focus to the field. */
  const codeWithSwitch = (id: string) => (
    <>
      {codeField(id, useRecovery ? 'Recovery code' : 'Code from the app', useRecovery)}
      <button
        type="button"
        className="btn btn-ghost btn-sm justify-self-start"
        onClick={() => {
          setUseRecovery(!useRecovery)
          setCode('')
          setError(null)
          document.getElementById(id)?.focus()
        }}
      >
        {useRecovery ? 'Use a code from the app instead' : 'Use a recovery code instead'}
      </button>
    </>
  )

  const actions = (submitLabel: string, busyLabel: string, ready: boolean) => (
    <div className="flex flex-wrap gap-2">
      <button type="submit" className="btn btn-primary" disabled={!ready || busy}>
        {busy ? busyLabel : submitLabel}
      </button>
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => (step.kind === 'scan' ? void cancel() : reset())}>
        Cancel
      </button>
    </div>
  )

  return (
    <section className="panel" aria-labelledby="two-factor-title">
      <div className="panel-head">
        <h2 className="panel-title" id="two-factor-title">
          Two-factor sign-in
        </h2>
        <span className={`badge ${status.enabled ? 'badge-live' : ''}`}>
          <span className={`dot ${status.enabled ? '' : 'dot-off'}`} aria-hidden="true" />
          {status.enabled ? 'On' : 'Off'}
        </span>
      </div>
      <div className="panel-body" ref={body}>
        {step.kind === 'idle' && (
          <>
            <p className="m-0 muted">
              {status.enabled
                ? `On since ${dateTime(status.enabledAt!)}. Signing in asks for a code from your app after the password. ${count(status.recoveryCodesLeft, 'recovery code')} left.`
                : 'After the password, signing in asks for a six-digit code from an authenticator app on your phone, so the password alone opens nothing.'}
            </p>
            {status.enabled && status.recoveryCodesLeft <= 3 && (
              <Notice kind="warn">
                {status.recoveryCodesLeft === 0
                  ? 'No recovery codes are left. Make new ones, or a lost phone locks you out.'
                  : 'Few recovery codes are left. Make new ones before they run out.'}
              </Notice>
            )}
            {keyMissing && !status.enabled && (
              <Notice kind="warn">
                Setup is off until the server has <code className="mono">TOTP_ENCRYPTION_KEY</code>, 32 random bytes in base64,
                which encrypts the secret in the database.
              </Notice>
            )}
            {status.embeddedKey && (
              <p className="m-0 faint" style={{ fontSize: '0.8125rem' }}>
                The embedded database uses a fixed development key, so a secret made here is for trying this out.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {status.enabled ? (
                <>
                  <button type="button" className="btn btn-outline" onClick={() => reset({ kind: 'regenerate' })}>
                    New recovery codes
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => reset({ kind: 'disable' })}>
                    Turn off
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-primary" disabled={keyMissing} onClick={() => reset({ kind: 'begin' })}>
                  Set up two-factor sign-in
                </button>
              )}
            </div>
          </>
        )}

        {error && step.kind !== 'idle' && <Notice kind="err">{error.message}</Notice>}

        {step.kind === 'begin' && (
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (password) void begin()
            }}
          >
            <p className="m-0 muted">Your password first, so a browser left signed in can’t turn this on for someone else.</p>
            {passwordField('two-factor-begin-password')}
            {actions('Continue', 'Checking…', Boolean(password))}
          </form>
        )}

        {step.kind === 'scan' && (
          <form
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault()
              if (code) void confirm()
            }}
          >
            <ol className="setup-steps">
              <li>
                <p className="m-0">Scan this with an authenticator app, or open the link on this device.</p>
                <div className="setup-secret">
                  <QrCode value={step.uri} label="QR code for the authenticator app" />
                  <div className="grid min-w-0 content-start gap-3">
                    <a className="btn btn-outline btn-sm justify-self-start" href={step.uri}>
                      Open in an authenticator app
                    </a>
                    <div className="field">
                      <span className="field-label" id="secret-label">
                        Or type the key
                      </span>
                      <code className="secret-key" aria-labelledby="secret-label">
                        {grouped(step.secret)}
                      </code>
                      <p className="field-help">Time-based, six digits, every 30 seconds.</p>
                    </div>
                  </div>
                </div>
              </li>
              <li>
                <p className="m-0">Type the code the app shows now. Two-factor sign-in starts once it matches.</p>
                {codeField('two-factor-confirm-code', 'Code from the app')}
              </li>
            </ol>
            {actions('Turn on', 'Checking…', code.trim().length >= 6)}
          </form>
        )}

        {step.kind === 'codes' && <RecoveryCodes codes={step.codes} fresh={step.fresh} email={email} onDone={() => reset()} />}

        {step.kind === 'disable' && (
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (password && code) void disable()
            }}
          >
            <p className="m-0 muted">Your password and a code. Signing in goes back to the password alone, and the recovery codes stop working.</p>
            {passwordField('two-factor-off-password')}
            {codeWithSwitch('two-factor-off-code')}
            {actions('Turn off two-factor sign-in', 'Turning off…', Boolean(password && code))}
          </form>
        )}

        {step.kind === 'regenerate' && (
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (password && code) void regenerate()
            }}
          >
            <p className="m-0 muted">
              Your password and a code. Ten new recovery codes replace every old one, used or not.
            </p>
            {passwordField('two-factor-codes-password')}
            {codeWithSwitch('two-factor-codes-code')}
            {actions('Make new codes', 'Making…', Boolean(password && code))}
          </form>
        )}
      </div>
    </section>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { setReauthenticate } from '@/lib/api-client'
import { announceSignIn } from '@/lib/on-return'
import { signInWithCode, signInWithPassword } from '@/lib/sign-in-client'
import { CodeField } from '../admin/CodeField'
import { Dialog } from './Dialog'
import { Notice } from './feedback'

/**
 * Signs in again over the editor when the session runs out, instead of
 * sending the person to the login page and dropping what they typed. The
 * request that met the 401 waits behind this and is sent again on success.
 */
export function SignInDialog({ email: knownEmail, onDone }: { email: string; onDone: (signedIn: boolean) => void }) {
  const [email, setEmail] = useState(knownEmail)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Two-factor sign-in: after the password, a code.
  const [needsCode, setNeedsCode] = useState(false)
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState(false)

  async function submit() {
    setBusy(true)
    setError(null)
    // Plain fetch inside: a wrong password is a 401 too, and must not reopen this.
    const result = needsCode ? await signInWithCode(code, recovery) : await signInWithPassword(email, password)
    setBusy(false)
    if (result.kind === 'done') {
      onDone(true)
      return
    }
    if (result.kind === 'code') {
      setPassword('')
      setNeedsCode(true)
      return
    }
    setError(result.message)
    if (result.restart) {
      setNeedsCode(false)
      setPassword('')
      setCode('')
      setRecovery(false)
    }
  }
  const ready = needsCode ? Boolean(code.trim()) : Boolean(email && password)

  return (
    <Dialog
      title="Sign in again"
      subtitle="Your session ended. Your unsaved edits are still here, and what you were doing carries on once you sign in."
      onClose={() => onDone(false)}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={() => onDone(false)} disabled={busy}>
            Not now
          </button>
          <button type="submit" form="sign-in-again" className="btn btn-primary" disabled={busy || !ready}>
            {busy ? 'Signing in…' : needsCode ? 'Verify' : 'Sign in'}
          </button>
        </>
      }
    >
      <form
        id="sign-in-again"
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (ready) void submit()
        }}
      >
        {error && <Notice kind="err">{error}</Notice>}
        {needsCode && (
          <CodeField
            id="sign-in-code"
            value={code}
            recovery={recovery}
            onChange={setCode}
            onToggle={() => {
              setRecovery(!recovery)
              setCode('')
            }}
          />
        )}
        <div className="field" hidden={needsCode}>
          <label className="field-label" htmlFor="sign-in-email">
            Email
          </label>
          <input
            id="sign-in-email"
            className="input"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            readOnly={Boolean(knownEmail)}
            required
          />
        </div>
        <div className="field" hidden={needsCode}>
          <label className="field-label" htmlFor="sign-in-password">
            Password
          </label>
          <input
            id="sign-in-password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            data-autofocus
            required={!needsCode}
          />
        </div>
      </form>
    </Dialog>
  )
}

/**
 * Registers the dialog as the answer to a 401 from `apiFetch`, for as long
 * as the shell is open. "Not now" lets the waiting request fail as it would
 * have, with the route's own "Sign in to continue".
 */
export function SessionGate({ email }: { email: string }) {
  const [waiting, setWaiting] = useState<((signedIn: boolean) => void) | null>(null)

  useEffect(() => {
    let open: ((signedIn: boolean) => void) | null = null
    setReauthenticate(
      () =>
        new Promise<boolean>((resolve) => {
          open = resolve
          setWaiting(() => resolve)
        }),
    )
    // Unmounted with the dialog up (signed out, say): the waiting requests
    // fail as they would have, instead of hanging.
    return () => {
      setReauthenticate(null)
      open?.(false)
    }
  }, [])

  if (!waiting) return null
  return (
    <SignInDialog
      email={email}
      onDone={(signedIn) => {
        waiting(signedIn)
        setWaiting(null)
        if (signedIn) announceSignIn()
      }}
    />
  )
}

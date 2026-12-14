'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Brand } from '@/components/ui/Brand'
import { Notice } from '@/components/ui/feedback'
import { CodeField } from '@/components/admin/CodeField'
import { signInWithCode, signInWithPassword, type SignInStep } from '@/lib/sign-in-client'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [step, setStep] = useState<'password' | 'code'>('password')
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function follow(result: SignInStep) {
    if (result.kind === 'done') {
      router.replace('/')
      router.refresh()
      return
    }
    setBusy(false)
    if (result.kind === 'code') {
      // The server holds the challenge now; the password needn't stay in memory.
      setPassword('')
      setStep('code')
      setError(null)
      return
    }
    setError(result.message)
    if (result.restart) backToPassword(result.message)
  }

  function backToPassword(message: string | null = null) {
    setStep('password')
    setPassword('')
    setCode('')
    setRecovery(false)
    setError(message)
    requestAnimationFrame(() => document.getElementById('password')?.focus())
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    follow(step === 'password' ? await signInWithPassword(email, password) : await signInWithCode(code, recovery))
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <form onSubmit={handleSubmit} className="grid w-full max-w-[22rem] gap-6">
        <Brand />
        <div>
          <h1 className="screen-title">{step === 'password' ? 'Sign in' : 'One more step'}</h1>
          <p className="screen-lede">
            {step === 'password' ? 'The editor behind norav.dev.' : 'Two-factor sign-in is on for this account.'}
          </p>
        </div>

        {error && <Notice kind="err">{error}</Notice>}

        {step === 'password' ? (
          <>
            <div className="field">
              <label className="field-label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                className="input"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                className="input"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
          </>
        ) : (
          <CodeField
            id="code"
            value={code}
            recovery={recovery}
            onChange={setCode}
            onToggle={() => {
              setRecovery(!recovery)
              setCode('')
            }}
          />
        )}

        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? (step === 'password' ? 'Signing in…' : 'Checking…') : step === 'password' ? 'Sign in' : 'Verify'}
        </button>
        {step === 'code' && (
          <button
            type="button"
            className="btn btn-ghost btn-block"
            onClick={() => backToPassword()}
          >
            Back
          </button>
        )}
      </form>
    </main>
  )
}

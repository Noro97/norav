'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Brand } from '@/components/ui/Brand'
import { Notice } from '@/components/ui/feedback'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)

    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }).catch(() => null)

    if (response?.ok) {
      router.replace('/')
      router.refresh()
      return
    }

    const body = await response?.json().catch(() => null)
    setError(body?.error?.message ?? (response ? 'Sign-in failed.' : 'The server did not answer.'))
    setBusy(false)
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <form onSubmit={handleSubmit} className="grid w-full max-w-[22rem] gap-6">
        <Brand />
        <div>
          <h1 className="screen-title">Sign in</h1>
          <p className="screen-lede">The editor behind norav.dev.</p>
        </div>

        {error && <Notice kind="err">{error}</Notice>}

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

        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}

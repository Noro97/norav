'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { Notice } from '../ui/feedback'
import { ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import type { AccountData } from './account-api'
import { PasswordPanel } from './PasswordPanel'
import { SessionsPanel } from './SessionsPanel'
import { TwoFactorPanel } from './TwoFactorPanel'

/** The owner's own account: the password, two-factor sign-in and every open session. */
export function AccountScreen() {
  const [account, setAccount] = useState<AccountData | null>(null)
  const [failed, setFailed] = useState(false)
  const asked = useRef(0)

  const load = useCallback(async () => {
    const ticket = ++asked.current
    const response = await apiFetch('/api/admin/account').catch(() => null)
    const body = response?.ok ? await response.json().catch(() => null) : null
    // Two revokes in a row: only the answer to the later reload is current.
    if (ticket !== asked.current) return
    if (body?.data) {
      setAccount(body.data)
      setFailed(false)
    } else {
      setFailed(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <>
      <ScreenBar crumbs={['Admin', 'Account']} />
      <div className="screen grid gap-6" style={{ maxWidth: 820 }}>
        <ScreenHead title="Account" lede={account ? account.email : 'Signing in, and where you are signed in.'} />
        {failed && (
          <Notice kind="err">
            The account did not load.{' '}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
              Try again
            </button>
          </Notice>
        )}
        {!account ? (
          !failed && <Skeleton lines={3} />
        ) : (
          <>
            <TwoFactorPanel email={account.email} status={account.twoFactor} onChanged={() => void load()} />
            <SessionsPanel sessions={account.sessions} onChanged={() => void load()} />
            <PasswordPanel email={account.email} minLength={account.minPasswordLength} onChanged={() => void load()} />
          </>
        )}
      </div>
    </>
  )
}

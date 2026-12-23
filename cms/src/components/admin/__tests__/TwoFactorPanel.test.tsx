// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Admin } from '@/components/shell/admin-context'
import { fakeAdmin, fakeServer, Shell } from '@/test/admin'
import { TwoFactorPanel } from '../TwoFactorPanel'

const ON = { enabled: true, enabledAt: '2026-12-01T10:00:00Z', pending: false, recoveryCodesLeft: 2, keyProblem: null, embeddedKey: false }

beforeEach(() => {
  vi.unstubAllGlobals()
})
afterEach(cleanup)

describe('TwoFactorPanel', () => {
  it('asks about the recovery codes, not about edits this device keeps, before they are left', async () => {
    const fake = fakeServer(() => ({ body: { data: { recoveryCodes: ['aaaa-bbbb', 'cccc-dddd'] } } }))
    vi.stubGlobal('fetch', fake.fetch)
    const setUnsaved = vi.fn<Admin['setUnsaved']>()
    render(
      <Shell admin={fakeAdmin({ setUnsaved })}>
        <TwoFactorPanel email="editor@example.test" status={ON} onChanged={() => undefined} />
      </Shell>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'New recovery codes' }))
    await user.type(screen.getByLabelText('Current password'), 'made up here')
    await user.type(screen.getByLabelText(/code/i, { selector: '#two-factor-codes-code' }), '123456')
    await user.click(screen.getByRole('button', { name: 'Make new codes' }))
    await screen.findByText('aaaa-bbbb')

    const [unsaved, leave] = setUnsaved.mock.lastCall ?? []
    expect(unsaved).toBe(true)
    expect(leave?.title).toBe('Leave without the recovery codes?')
    expect(leave?.body).not.toContain('This device keeps them')
  })
})

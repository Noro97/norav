// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeAdmin, fakeServer, pageSummary, Shell, type Call } from '@/test/admin'
import { PageSettingsDialog } from '../PageSettingsDialog'

let server: { calls: Call[] }

function renderSettings() {
  const page = pageSummary('about', { seo: { en: { title: 'As this list has it' } } })
  const fake = fakeServer((call) => (call.method === 'PATCH' ? { body: { data: { page: { slug: 'about' } } } } : undefined))
  vi.stubGlobal('fetch', fake.fetch)
  server = fake
  const onSaved = vi.fn()
  render(
    <Shell admin={fakeAdmin({ pages: [page] })}>
      <PageSettingsDialog page={page} onClose={() => undefined} onSaved={onSaved} onDeleted={() => undefined} />
    </Shell>,
  )
  return { user: userEvent.setup(), onSaved }
}

const saved = () => server.calls.find((call) => call.method === 'PATCH')?.body

beforeEach(() => vi.unstubAllGlobals())
afterEach(cleanup)

describe('saving a page’s settings', () => {
  it('leaves the listing alone when only the status changed, so an older copy of it can’t come back', async () => {
    const { user, onSaved } = renderSettings()
    await user.click(screen.getByRole('radio', { name: 'Draft' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('about'))
    expect(saved()).toEqual({ status: 'draft' })
  })

  it('sends the listing once it is edited', async () => {
    const { user, onSaved } = renderSettings()
    const title = screen.getByDisplayValue('As this list has it')
    await user.type(title, '!')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(saved()).toEqual({ seo: { en: { title: 'As this list has it!' } } })
  })
})

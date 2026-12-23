// @vitest-environment jsdom
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MediaScreen } from '@/components/media/MediaScreen'
import { RedirectsScreen } from '@/components/redirects/RedirectsScreen'
import { TrashScreen } from '@/components/trash/TrashScreen'
import { fakeAdmin, fakeServer, Shell } from '@/test/admin'
import { HistoryScreen } from '../HistoryScreen'

const MEDIA = {
  media: [],
  total: 0,
  counts: { library: 0, image: 0, video: 0, document: 0, unused: 0, trash: 0 },
  tags: [],
  storage: 'local',
  trashDays: 30,
}

const SCHEDULES = { enabled: true, off: null, deployHook: true, pending: [], recent: [] }

/** A list that did not load must not say there is nothing in it. */
const SCREENS: [string, ReactElement, string, unknown, string][] = [
  ['the history', <HistoryScreen key="h" />, '/api/admin/publications', { publications: [], drafts: 'match', restoreLive: null }, 'Nothing published yet'],
  ['the trash', <TrashScreen key="t" />, '/api/admin/trash', { items: [] }, 'The trash is empty'],
  ['the redirects', <RedirectsScreen key="r" />, '/api/admin/redirects', { redirects: [], fixed: [] }, 'No redirects yet'],
  ['the library', <MediaScreen key="m" />, '/api/admin/media?', MEDIA, 'No files yet'],
]

beforeEach(() => vi.unstubAllGlobals())
afterEach(cleanup)

describe.each(SCREENS)('%s, when it did not load', (_, element, url, data, empty) => {
  it('says so with a way to try again, and says it is empty only once it is known to be', async () => {
    let up = false
    const fake = fakeServer((call) => {
      if (call.url.startsWith('/api/admin/schedules')) return { body: { data: SCHEDULES } }
      if (!call.url.startsWith(url)) return undefined
      return up ? { body: { data } } : { status: 500, body: { error: { code: 'server_error', message: 'No.' } } }
    })
    vi.stubGlobal('fetch', fake.fetch)
    render(<Shell admin={fakeAdmin()}>{element}</Shell>)

    const retry = await screen.findByRole('button', { name: 'Try again' })
    expect(screen.queryByText(empty)).toBeNull()

    up = true
    await userEvent.setup().click(retry)
    expect(await screen.findByText(empty)).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull())
  })
})

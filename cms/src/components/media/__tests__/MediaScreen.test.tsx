// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { WorkspaceView } from '@/lib/admin-route'
import { fakeAdmin, fakeServer, Shell } from '@/test/admin'
import { MediaScreen } from '../MediaScreen'
import type { MediaItem } from '../use-media'

const FILE: MediaItem = {
  id: 'f1',
  url: '/uploads/desk.png',
  mime: 'image/png',
  width: 800,
  height: 600,
  size_bytes: '1000',
  alt: { en: 'A desk' },
  caption: {},
  name: 'Desk',
  tags: [],
  version: 'v1',
  usedBy: [],
}

const LIST = {
  media: [FILE],
  total: 1,
  counts: { library: 1, image: 1, video: 0, document: 0, unused: 1, trash: 0 },
  tags: [],
  storage: 'local',
  trashDays: 30,
}

const at = (view: WorkspaceView) => (
  <Shell admin={fakeAdmin({ view })}>
    <MediaScreen />
  </Shell>
)

beforeEach(() => {
  vi.unstubAllGlobals()
  vi.stubGlobal('fetch', fakeServer((call) => (call.url.startsWith('/api/admin/media?') ? { body: { data: LIST } } : undefined)).fetch)
})
afterEach(cleanup)

it('closes the file’s drawer when the address moves on, so words let go of don’t stay in it', async () => {
  const { rerender } = render(at({ kind: 'media', section: 'unused' }))
  await userEvent.setup().click(await screen.findByRole('button', { name: /Desk/ }))
  expect(await screen.findByLabelText(/^Name/)).toBeTruthy()

  // The browser's Back, once "Discard" was the answer.
  rerender(at({ kind: 'media' }))
  await waitFor(() => expect(screen.queryByLabelText(/^Name/)).toBeNull())

  rerender(at({ kind: 'media', id: 'f1' }))
  expect(await screen.findByLabelText(/^Name/)).toBeTruthy()
  rerender(at({ kind: 'media' }))
  await waitFor(() => expect(screen.queryByLabelText(/^Name/)).toBeNull())
})

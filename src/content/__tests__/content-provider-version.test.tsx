import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import '@/i18n'
import { ContentProvider, useContent } from '../ContentProvider'
import en from '../snapshot.en.json'

const CMS = 'https://cms.test'
const baked = { ...(en as unknown as Snapshot), version: 80, checksum: 'baked' }

/** What the CMS answers: its manifest, at the version given, and that version's copy. */
function publish(version: number) {
  const asked: string[] = []
  vi.stubGlobal('fetch', (address: string) => {
    asked.push(address)
    const body = address.includes('/manifest') ? { version, checksum: `live-${version}` } : { ...baked, version, checksum: `live-${version}` }
    return Promise.resolve(new Response(JSON.stringify(body)))
  })
  return asked
}

function Version() {
  return <p data-testid="version">{useContent().snapshot.version}</p>
}

async function visit() {
  render(
    <MemoryRouter>
      <ContentProvider baked={{ en: baked, ru: baked }}>
        <Version />
      </ContentProvider>
    </MemoryRouter>,
  )
  // jsdom has no idle callback, so the check comes with the provider's own timer.
  await act(() => vi.advanceTimersByTimeAsync(2500))
  return screen.getByTestId('version').textContent
}

describe('the check for a newer publish', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubEnv('VITE_CMS_URL', CMS)
    vi.stubEnv('PROD', true)
    vi.stubEnv('DEV', false)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('swaps in a version newer than the page was built with', async () => {
    publish(81)
    expect(await visit()).toBe('81')
  })

  // The CDN keeps the manifest for a while, so just after a publish it can still name the version before this build's.
  it('keeps the page as it was built when the manifest is older, and fetches no copy', async () => {
    const asked = publish(79)
    expect(await visit()).toBe('80')
    expect(asked).toEqual([`${CMS}/api/public/manifest`])
  })

  it('takes an older number in development, where a new local database starts again from one', async () => {
    vi.stubEnv('PROD', false)
    vi.stubEnv('DEV', true)
    publish(3)
    expect(await visit()).toBe('3')
  })
})

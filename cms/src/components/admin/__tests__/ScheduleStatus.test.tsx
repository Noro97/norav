// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { fakeAdmin, fakeServer, Shell } from '@/test/admin'
import type { Schedule } from '../schedule-store'
import { ScheduleLine, ScheduleStatus } from '../ScheduleStatus'

const NOW = new Date('2026-12-23T09:00:00Z')
const LATE = /should have gone out by now/

const due = (minutesAgo: number, status: Schedule['status'] = 'pending'): Schedule => ({
  id: 'a',
  runAt: new Date(NOW.getTime() - minutesAgo * 60_000).toISOString(),
  pages: null,
  note: null,
  status,
  result: null,
  version: null,
  createdAt: '2026-12-22T09:00:00.000Z',
  ranAt: null,
})
const show = (schedule: Schedule) =>
  render(
    <Shell admin={fakeAdmin({})}>
      <ScheduleLine schedule={schedule} />
    </Shell>,
  )

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('ScheduleLine', () => {
  it('says so when a publish is later than two runs apart, and what to do', () => {
    show(due(31))
    expect(screen.getByText(LATE).textContent).toBe('Late: it should have gone out by now. Publish by hand and cancel this, or move it.')
  })

  it('says nothing while the next run can still take it, or before its time', () => {
    show(due(29))
    show(due(-60))
    expect(screen.queryByText(LATE)).toBeNull()
  })

  it('says nothing of one that is running', () => {
    show(due(31, 'running'))
    expect(screen.queryByText(LATE)).toBeNull()
  })
})

describe('ScheduleStatus', () => {
  it('reads again once a publish is due, so one that went out on time is never called late', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(NOW)
    let pending = [due(-1)]
    const server = fakeServer(() => ({ body: { data: { enabled: true, off: null, deployHook: true, pending, recent: [] } } }))
    vi.stubGlobal('fetch', server.fetch)
    render(
      <Shell admin={fakeAdmin({})}>
        <ScheduleStatus />
      </Shell>,
    )
    expect(await screen.findByText(/the whole site/)).toBeTruthy()
    const reads = server.calls.length

    // Not due yet: nothing to ask for.
    await act(() => vi.advanceTimersByTimeAsync(30_000))
    expect(server.calls.length).toBe(reads)

    pending = []
    await act(() => vi.advanceTimersByTimeAsync(32 * 60_000))
    expect(server.calls.length).toBeGreaterThan(reads)
    expect(screen.queryByText(LATE)).toBeNull()
    expect(screen.queryByText(/the whole site/)).toBeNull()
  })
})

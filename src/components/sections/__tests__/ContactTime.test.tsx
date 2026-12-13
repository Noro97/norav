import { act, render } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ContactTime } from '../ContactTime'

const ENGLISH = {
  label: 'Time in Yerevan',
  phrases: { ahead: '{gap} ahead of you', behind: '{gap} behind you', same: 'the same as yours' },
  zone: 'UTC+4',
  locale: 'en' as const,
}

const RUSSIAN = {
  label: 'Время в Ереване',
  phrases: { ahead: 'на {gap} позже, чем у вас', behind: 'на {gap} раньше, чем у вас', same: 'как у вас' },
  zone: 'UTC+4',
  locale: 'ru' as const,
}

/** The reader's device, `east` minutes east of UTC. */
function readerAt(east: number) {
  vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(-east)
}

/** The line: the only paragraph each test renders. */
const line = () => document.querySelector('p')!

describe('ContactTime', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // 10:07 UTC, so 14:07 in Yerevan.
    vi.setSystemTime(new Date('2026-12-12T10:07:30Z'))
    readerAt(60)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('renders the static line from the copy on the server, with no clock', () => {
    const html = renderToString(<ContactTime {...ENGLISH} />)
    expect(html).toContain('Time in Yerevan')
    expect(html).toContain('UTC+4')
    expect(html).not.toContain('2:07')
    expect(html).not.toContain('ahead')
  })

  it('hydrates the prerendered line without a mismatch, then tells the time', async () => {
    const html = renderToString(<ContactTime {...ENGLISH} />)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const recoverable: unknown[] = []
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    await act(async () => {
      hydrateRoot(container, <ContactTime {...ENGLISH} />, { onRecoverableError: (error) => recoverable.push(error) })
    })

    expect(recoverable).toEqual([])
    expect(consoleError).not.toHaveBeenCalled()
    expect(container.textContent).toContain('2:07')
    expect(container.textContent).toContain('3 hours ahead of you')
    container.remove()
  })

  it('reads with spaces where the dots are, since the dots are hidden from screen readers', () => {
    render(<ContactTime {...ENGLISH} />)
    const heard = line().cloneNode(true) as HTMLElement
    heard.querySelectorAll('[aria-hidden="true"]').forEach((element) => element.remove())
    expect(heard.textContent?.replace(/\s+/g, ' ').trim()).toBe('Time in Yerevan 2:07 PM 3 hours ahead of you')
  })

  it('marks the clock up as a time, in 24-hour form whatever the language shows', () => {
    render(<ContactTime {...ENGLISH} />)
    expect(line().querySelector('time')).toHaveAttribute('datetime', '14:07')
    expect(line().querySelector('time')).toHaveTextContent('2:07 PM')
  })

  it("says how far behind the reader's clock it is, or that it's the same", () => {
    readerAt(-5 * 60)
    const { unmount } = render(<ContactTime {...ENGLISH} />)
    expect(line()).toHaveTextContent('9 hours ahead of you')
    unmount()

    readerAt(5.5 * 60)
    const second = render(<ContactTime {...ENGLISH} />)
    expect(line()).toHaveTextContent('1 hour 30 minutes behind you')
    second.unmount()

    readerAt(4 * 60)
    render(<ContactTime {...ENGLISH} />)
    expect(line()).toHaveTextContent('the same as yours')
  })

  it('speaks Russian on a Russian page', () => {
    readerAt(3 * 60)
    render(<ContactTime {...RUSSIAN} />)
    expect(line()).toHaveTextContent('Время в Ереване')
    expect(line()).toHaveTextContent('14:07')
    expect(line()).toHaveTextContent('на 1 час позже, чем у вас')
  })

  it('moves to the next minute when it comes', () => {
    render(<ContactTime {...ENGLISH} />)
    expect(line()).toHaveTextContent('2:07')
    act(() => {
      vi.advanceTimersByTime(30_000)
    })
    expect(line()).toHaveTextContent('2:08')
  })

  it('keeps the static line when the zone is not an offset it can read', () => {
    render(<ContactTime {...ENGLISH} zone="Asia/Yerevan" />)
    expect(line()).toHaveTextContent('Time in Yerevan')
    expect(line()).toHaveTextContent('Asia/Yerevan')
    expect(line()).not.toHaveTextContent('ahead')
  })
})

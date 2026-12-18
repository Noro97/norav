import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { DeviceCarousel } from '../DeviceCarousel'

const still = (name: string, portrait: boolean) => ({ image: `/${name}.webp`, video: '', alt: name, caption: `About ${name}`, portrait, autoplay: false })
const FIGURES = [still('home', false), still('home-phone', true), still('search', false), still('search-phone', true)]
const SLIDES = [{ desktop: 0, phone: 1 }, { desktop: 2, phone: 3 }]

/** A slide off the screen is inert: not seen, not reached by Tab. */
const isShown = (name: string) => screen.getByAltText(name).closest('[inert]') === null

beforeAll(async () => {
  await import('@/i18n')
  await (await import('@/i18n/lazy-namespaces')).loadNamespaces(['projects'])
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})

describe('DeviceCarousel', () => {
  it('moves the laptop and the phone with one press', async () => {
    const user = userEvent.setup()
    render(<DeviceCarousel figures={FIGURES} slides={SLIDES} onOpen={vi.fn()} />)
    expect([isShown('home'), isShown('home-phone'), isShown('search'), isShown('search-phone')]).toEqual([true, true, false, false])

    await user.click(screen.getByRole('button', { name: 'Next picture' }))

    expect([isShown('home'), isShown('home-phone'), isShown('search'), isShown('search-phone')]).toEqual([false, false, true, true])
    expect(screen.getByText('2 of 2')).toBeInTheDocument()
  })

  it('stops at either end and keeps the arrow focusable', async () => {
    const user = userEvent.setup()
    render(<DeviceCarousel figures={FIGURES} slides={SLIDES} onOpen={vi.fn()} />)
    const previous = screen.getByRole('button', { name: 'Previous picture' })
    expect(previous).toHaveAttribute('aria-disabled', 'true')
    await user.click(previous)
    expect(isShown('home')).toBe(true)
    expect(previous).toHaveFocus()
  })

  it('steps with the arrow keys and hands focus to the arrow when the capture slides away', async () => {
    const user = userEvent.setup()
    render(<DeviceCarousel figures={FIGURES} slides={SLIDES} onOpen={vi.fn()} />)
    screen.getByRole('button', { name: 'home' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(isShown('search')).toBe(true)
    expect(screen.getByRole('button', { name: 'Next picture' })).toHaveFocus()
  })

  it('leaves Alt with an arrow to the browser, and focus alone at the end', async () => {
    const user = userEvent.setup()
    render(<DeviceCarousel figures={FIGURES} slides={SLIDES} onOpen={vi.fn()} />)
    const home = screen.getByRole('button', { name: 'home' })
    home.focus()
    await user.keyboard('{ArrowLeft}{Alt>}{ArrowRight}{/Alt}')
    expect(isShown('home')).toBe(true)
    expect(home).toHaveFocus()
  })

  it('steps on a swipe and ignores a small movement or a scroll that drifts', () => {
    render(<DeviceCarousel figures={FIGURES} slides={SLIDES} onOpen={vi.fn()} />)
    const surface = screen.getByAltText('home')
    const swipe = (to: number, down = 0) => {
      fireEvent.touchStart(surface, { touches: [{ clientX: 200, clientY: 0 }] })
      fireEvent.touchEnd(surface, { changedTouches: [{ clientX: to, clientY: down }] })
    }
    swipe(180)
    swipe(120, 300)
    expect(isShown('home')).toBe(true)
    swipe(100)
    expect(isShown('search')).toBe(true)
    swipe(300)
    expect(isShown('home')).toBe(true)
  })

  it('opens a capture by its place in the study', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    render(<DeviceCarousel figures={FIGURES} slides={SLIDES} onOpen={onOpen} />)
    const phone = screen.getByRole('button', { name: 'home-phone' })
    await user.click(phone)
    expect(onOpen).toHaveBeenCalledWith(1, phone)
  })

  it('shows the laptop alone for a study with no phone captures, and no arrows for one slide', () => {
    const { container } = render(<DeviceCarousel figures={[FIGURES[0]!]} slides={[{ desktop: 0 }]} onOpen={vi.fn()} />)
    expect(container.querySelector('img[src*="phone"]')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Next picture' })).toBeNull()
  })
})

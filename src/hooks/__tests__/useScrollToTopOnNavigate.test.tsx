import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { MemoryRouter, useNavigate, useSearchParams } from 'react-router'
import { useScrollToTopOnNavigate } from '../useScrollToTopOnNavigate'

const atAbout = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={['/about']}>{children}</MemoryRouter>

const renderPage = () =>
  renderHook(
    () => {
      useScrollToTopOnNavigate()
      return { navigate: useNavigate(), setSearch: useSearchParams()[1] }
    },
    { wrapper: atAbout },
  ).result

describe('useScrollToTopOnNavigate', () => {
  const scrollTo = vi.fn()
  beforeEach(() => vi.stubGlobal('scrollTo', scrollTo))
  afterEach(() => {
    scrollTo.mockClear()
    vi.unstubAllGlobals()
  })

  it('leaves the page where the browser put it on arrival', () => {
    renderPage()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('starts a new page at its top', () => {
    const page = renderPage()
    act(() => page.current.navigate('/contact'))
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
  })

  it('starts at the top again when a link leads to the page the reader is on', () => {
    const page = renderPage()
    act(() => page.current.navigate('/about'))
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
  })

  it('leaves the reader where they are when only the query changes, as choosing a tool does', () => {
    const page = renderPage()
    act(() => page.current.setSearch({ tool: 'React' }, { replace: true }))
    act(() => page.current.setSearch({ tool: 'Next.js' }, { replace: true }))
    act(() => page.current.setSearch({}, { replace: true }))
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('leaves the scroll to the browser on back and forward', () => {
    const page = renderPage()
    act(() => page.current.navigate('/contact'))
    scrollTo.mockClear()
    act(() => page.current.navigate(-1))
    expect(scrollTo).not.toHaveBeenCalled()
  })
})

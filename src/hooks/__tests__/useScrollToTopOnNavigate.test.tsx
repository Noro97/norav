import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { MemoryRouter, useNavigate, useSearchParams } from 'react-router'
import { useScrollToTopOnNavigate } from '../useScrollToTopOnNavigate'

const renderPage = (address = '/about') =>
  renderHook(
    () => {
      useScrollToTopOnNavigate()
      return { navigate: useNavigate(), setSearch: useSearchParams()[1] }
    },
    { wrapper: ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter> },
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

  describe('a section the address names (S30)', () => {
    const scrollIntoView = vi.fn()
    let section: HTMLElement
    beforeEach(() => {
      // BlockRenderer's wrapper has no box, so the section inside it is what scrolls into view.
      const wrapper = document.createElement('div')
      wrapper.className = 'contents'
      wrapper.dataset.section = 'demos'
      section = document.createElement('section')
      section.scrollIntoView = scrollIntoView
      wrapper.append(section)
      document.body.append(wrapper)
    })
    afterEach(() => {
      scrollIntoView.mockClear()
      document.body.replaceChildren()
    })

    it('lands a new page on it, not at its top', () => {
      const page = renderPage()
      act(() => page.current.navigate('/work#demos'))
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'instant' })
      expect(scrollTo).not.toHaveBeenCalled()
    })

    it('finds it beside a preview key', () => {
      const page = renderPage()
      act(() => page.current.navigate('/work#demos&preview=abc'))
      expect(scrollIntoView).toHaveBeenCalledTimes(1)
    })

    it('lands on it on arrival, from an address typed or shared', () => {
      renderPage('/work#demos')
      expect(scrollIntoView).toHaveBeenCalledTimes(1)
    })

    it('starts at the top when the fragment names no section of the page', () => {
      const page = renderPage()
      act(() => page.current.navigate('/contact#email'))
      expect(scrollIntoView).not.toHaveBeenCalled()
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
    })
  })

  it('leaves the scroll to the browser on back and forward', () => {
    const page = renderPage()
    act(() => page.current.navigate('/contact'))
    scrollTo.mockClear()
    act(() => page.current.navigate(-1))
    expect(scrollTo).not.toHaveBeenCalled()
  })
})

import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter, useLocation } from 'react-router'
import { useChosenTool } from '../useChosenTool'

vi.mock('@/content/useProfile', () => ({
  useProfile: () => ({ skills: [{ group: 'Frontend', items: 'React 19, Next.js 16, Vite' }] }),
}))
vi.mock('@/content/ContentProvider', () => ({
  useCollection: () => [
    { id: 'a', slug: 'a', data: { stack: [{ name: 'React' }, { name: 'Redux' }] } },
    { id: 'b', slug: 'b', data: { stack: [{ name: 'Next.js' }] } },
  ],
}))

const renderAt = (url: string) =>
  renderHook(() => ({ ...useChosenTool(), search: useLocation().search, hash: useLocation().hash }), {
    wrapper: ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>,
  }).result

function Chosen() {
  return <p>{useChosenTool().tool ?? 'none'}</p>
}

describe('useChosenTool', () => {
  it('offers the tools a role lists and the stack shows', () => {
    const chosen = renderAt('/about')
    expect([...chosen.current.tools].sort()).toEqual(['Next.js', 'React'])
    expect(chosen.current.tool).toBeUndefined()
  })

  it('reads ?tool= from the address, in any case', () => {
    expect(renderAt('/about?tool=react').current.tool).toBe('React')
  })

  it('ignores a tool no one can choose', () => {
    expect(renderAt('/about?tool=Redux').current.tool).toBeUndefined()
  })

  it('writes the choice to the address, and takes it away again', () => {
    const chosen = renderAt('/about?lang=x')
    act(() => chosen.current.choose('Next.js'))
    expect(chosen.current.tool).toBe('Next.js')
    expect(chosen.current.search).toBe('?lang=x&tool=Next.js')
    act(() => chosen.current.choose(undefined))
    expect(chosen.current.tool).toBeUndefined()
    expect(chosen.current.search).toBe('?lang=x')
  })

  it('keeps the hash, where a preview token rides', () => {
    const chosen = renderAt('/about#preview=token')
    act(() => chosen.current.choose('React'))
    expect(chosen.current.search).toBe('?tool=React')
    expect(chosen.current.hash).toBe('#preview=token')
  })

  it('chooses nothing in the prerendered page, which is the same file for every query', () => {
    const html = renderToString(
      <MemoryRouter initialEntries={['/about?tool=React']}>
        <Chosen />
      </MemoryRouter>,
    )
    expect(html).toBe('<p>none</p>')
  })
})

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Stack } from '../Stack'

const useBlock = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({
  useBlock,
  useCollection: () => [
    { id: 'a', slug: 'a', data: { company: 'Fendr', period: 'Sep 2026 — Present', stack: [{ name: 'React' }, { name: 'Orval' }] } },
    { id: 'b', slug: 'b', data: { company: 'Appfox', period: 'Sep 2023 — Jan 2024', stack: [{ name: 'Next.js' }] } },
    { id: 'c', slug: 'c', data: { company: 'TIRSoft LLC', period: 'May 2020 — Sep 2023', stack: [{ name: 'Next.js' }, { name: 'React' }] } },
  ],
}))
vi.mock('@/content/useProfile', () => ({
  useProfile: () => ({
    skills: [
      { group: 'Frontend', items: 'React 19, Next.js 16, Vite' },
      { group: 'Backend and data', items: 'Supabase (Edge Functions, RLS, pgmq), Hono' },
    ],
  }),
}))

function Where() {
  return <p data-testid="search">{useLocation().search}</p>
}

const renderAt = (url = '/about') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Stack />
      <Where />
    </MemoryRouter>,
  )

describe('Stack', () => {
  beforeEach(() => {
    useBlock.mockReturnValue({ content: { sectionLabel: 'Stack', title: 'What I work with.', description: '' }, settings: {}, anchorId: 'stack' })
  })

  it('lists every tool of every group, as the profile writes them', () => {
    renderAt()
    expect(screen.getByText('Frontend')).toBeInTheDocument()
    expect(screen.getByText('Vite')).toBeInTheDocument()
    expect(screen.getByText('Supabase (Edge Functions, RLS, pgmq)')).toBeInTheDocument()
  })

  it('lets a reader choose only the tools a role names', () => {
    renderAt()
    const buttons = screen.getAllByRole('button')
    expect(buttons.map((button) => button.textContent)).toEqual(['React 19', 'Next.js 16'])
    expect(buttons.every((button) => button.getAttribute('aria-pressed') === 'false')).toBe(true)
  })

  it('shows where a chosen tool was used, says so to a screen reader, and puts it in the address', async () => {
    const user = userEvent.setup()
    renderAt()
    await user.click(screen.getByRole('button', { name: 'Next.js 16' }))

    expect(screen.getByRole('button', { name: 'Next.js 16' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('search').textContent).toBe('?tool=Next.js')
    const used = screen.getByTestId('tool-roles')
    expect(used).toHaveAttribute('aria-live', 'polite')
    expect(within(used).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Sep 2023 — Jan 2024 · Appfox',
      'May 2020 — Sep 2023 · TIRSoft LLC',
    ])
  })

  it('takes the choice back on a second press', async () => {
    const user = userEvent.setup()
    renderAt()
    await user.click(screen.getByRole('button', { name: 'React 19' }))
    await user.click(screen.getByRole('button', { name: 'React 19' }))
    expect(screen.getByRole('button', { name: 'React 19' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('search').textContent).toBe('')
    expect(within(screen.getByTestId('tool-roles')).queryAllByRole('listitem')).toHaveLength(0)
  })

  it('opens with the tool in ?tool= chosen', () => {
    renderAt('/about?tool=react')
    expect(screen.getByRole('button', { name: 'React 19' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(screen.getByTestId('tool-roles')).getAllByRole('listitem')).toHaveLength(2)
  })
})

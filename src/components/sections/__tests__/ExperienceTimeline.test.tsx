import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ExperienceTimeline } from '../ExperienceTimeline'

const useBlock = vi.hoisted(() => vi.fn())
const useCollection = vi.hoisted(() => vi.fn())
const locale = vi.hoisted(() => ({ current: 'en' }))
vi.mock('@/content/ContentProvider', () => ({
  useBlock,
  useCollection,
  useAnchorPages: () => new Map(),
  useContent: () => ({
    locale: locale.current,
    isPreview: false,
    snapshot: {
      publishedAt: '2026-12-08T18:12:04.061Z',
      pages: [{ slug: 'about', blocks: [{ id: 'a', type: 'about', anchorId: null, content: {}, settings: {} }] }],
      collections: {},
    },
  }),
}))
vi.mock('@/content/useProfile', () => ({
  useProfile: () => ({ skills: [{ group: 'Frontend', items: 'React 19, Next.js 16, Storybook' }] }),
}))

const role = (slug: string, company: string, period: string, stack: string[], dates: { start?: string; end?: string }) => ({
  id: slug,
  slug,
  data: {
    role: 'Engineer',
    company,
    type: 'Remote',
    period,
    description: `${company}, described.`,
    achievements: [],
    image: '',
    stack: stack.map((name) => ({ name })),
    ...dates,
  },
})

const dated = [
  role('fendr', 'Fendr', 'Sep 2026 — Present', ['React', 'TypeScript'], { start: '2026-09' }),
  role('proof-app', 'Proof App', 'Nov 2025 — Jun 2026', ['React', 'Supabase'], { start: '2025-11', end: '2026-06' }),
  role('vizogen', 'Vizogen', 'Sep 2025 — Feb 2026', ['React'], { start: '2025-09', end: '2026-02' }),
  role('appfox', 'Appfox', 'Sep 2023 — Jan 2024', ['Next.js'], { start: '2023-09', end: '2024-01' }),
]
/** Version 38: the same rows, without dates. */
const undated = dated.map(({ data: { start: _start, end: _end, ...data }, ...rest }) => ({ ...rest, data }))

const block = (compact: boolean, settings: Record<string, unknown> = {}) => ({
  content: { sectionLabel: 'Experience', title: 'Since 2018, role by role.', description: '', linkLabel: 'Full experience' },
  settings: { compact, linkHref: '/about', ...settings },
  anchorId: 'experience',
})

const renderAt = (url = '/about') => {
  const view = render(
    <MemoryRouter initialEntries={[url]}>
      <ExperienceTimeline />
    </MemoryRouter>,
  )
  return { ...view, axis: view.container.querySelector('[data-career-axis]') }
}

describe('ExperienceTimeline', () => {
  beforeEach(() => {
    locale.current = 'en'
    useBlock.mockReturnValue(block(false))
    useCollection.mockReturnValue(dated)
  })

  it('lists the roles with their periods, for every reader', () => {
    renderAt()
    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(items[0]).toHaveTextContent('Sep 2026 — Present')
    expect(items[0]).toHaveTextContent('Fendr')
  })

  it.each([
    ['About', false],
    ['the home page', true],
  ])("gives a role's format a line of its own on %s, apart from its period and its description", (_page, compact) => {
    useBlock.mockReturnValue(block(compact))
    useCollection.mockReturnValue([{ ...dated[0]!, data: { ...dated[0]!.data, type: '6-month contract, part-time, remote' } }])
    renderAt(compact ? '/' : '/about')
    const item = screen.getByRole('listitem')
    expect(within(item).getByText('6-month contract, part-time, remote')).toBeInTheDocument()
    expect(within(item).getByText('Sep 2026 — Present')).toBeInTheDocument()
    expect(within(item).getByText('Fendr, described.')).toBeInTheDocument()
  })

  it.each([
    ['About', false],
    ['the home page', true],
  ])('draws no empty line on %s for a role with no format', (_page, compact) => {
    useBlock.mockReturnValue(block(compact))
    useCollection.mockReturnValue([{ ...dated[0]!, data: { ...dated[0]!.data, type: '' } }])
    const { container } = renderAt(compact ? '/' : '/about')
    expect([...container.querySelectorAll('li p')].filter((line) => line.textContent === '')).toEqual([])
  })

  it('draws no axis for rows without dates, as version 38 publishes them', () => {
    useCollection.mockReturnValue(undated)
    const { axis } = renderAt()
    expect(axis).toBeNull()
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
  })

  it('draws the roles on one axis, for the eye alone, the current one ending in a live mark', () => {
    const { axis } = renderAt()
    expect(axis).toHaveAttribute('aria-hidden', 'true')
    const bars = axis?.querySelectorAll('[data-role]') ?? []
    expect([...bars].map((bar) => bar.getAttribute('data-role'))).toEqual(['fendr', 'proof-app', 'vizogen', 'appfox'])
    expect([...bars].filter((bar) => bar.hasAttribute('data-current')).map((bar) => bar.getAttribute('data-role'))).toEqual(['fendr'])
    expect(axis).toHaveTextContent('2024')
  })

  it('writes each bar’s place into the page, so the prerendered HTML is final', () => {
    const { axis } = renderAt()
    const appfox = axis?.querySelector('[data-role="appfox"]') as HTMLElement
    expect(appfox.style.getPropertyValue('--a')).toBe('0')
    expect(Number(appfox.style.getPropertyValue('--b'))).toBeGreaterThan(0)
    expect(appfox.style.getPropertyValue('--lane')).toBe('0')
    const proof = axis?.querySelector('[data-role="proof-app"]') as HTMLElement
    expect(proof.style.getPropertyValue('--lane')).toBe('1')
  })

  it('draws no axis on the home page, where the roles stand side by side (S29)', () => {
    useBlock.mockReturnValue(block(true))
    const { axis } = renderAt('/')
    expect(axis).toBeNull()
  })

  it('shows the newest roles up to its limit, the axis drawing only those', () => {
    useBlock.mockReturnValue(block(false, { limit: 3 }))
    const { axis } = renderAt()
    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(items.map((item) => item.querySelector('h3')?.textContent)).toEqual([
      expect.stringContaining('Fendr'),
      expect.stringContaining('Proof App'),
      expect.stringContaining('Vizogen'),
    ])
    expect([...(axis?.querySelectorAll('[data-role]') ?? [])].map((bar) => bar.getAttribute('data-role'))).toEqual([
      'fendr',
      'proof-app',
      'vizogen',
    ])
  })

  it.each([
    ['no limit, as every version before 0053 publishes', undefined],
    ['a number written as words', '3'],
    ['none', 0],
    ['fewer than none', -2],
    ['part of a role', 2.5],
  ])('shows every role for %s, since publish passes settings through unchecked', (_name, limit) => {
    useBlock.mockReturnValue(block(true, { limit }))
    renderAt('/')
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(4)
  })

  it('names each role on the home page by its company, a heading of its own, with the role, period and line under it', () => {
    useBlock.mockReturnValue(block(true, { limit: 3 }))
    renderAt('/')
    const first = within(screen.getByRole('list')).getAllByRole('listitem')[0]!
    expect(within(first).getByRole('heading', { level: 3 })).toHaveTextContent(/^Fendr$/)
    expect(first).toHaveTextContent('Engineer')
    expect(first).toHaveTextContent('Sep 2026 — Present')
    expect(first).toHaveTextContent('Fendr, described.')
  })

  it('links the full experience in the reader’s language, which a setting never got before', () => {
    locale.current = 'ru'
    useBlock.mockReturnValue(block(true))
    renderAt('/ru/')
    expect(screen.getByRole('link', { name: /Full experience/ })).toHaveAttribute('href', '/ru/about')
  })

  it('marks the roles that used the tool in ?tool=, in the list and on the axis', () => {
    const { axis } = renderAt('/about?tool=next.js')
    const items = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(items.map((item) => item.hasAttribute('data-uses'))).toEqual([false, false, false, true])
    const lit = axis?.querySelectorAll('[data-lit]') ?? []
    expect([...lit].map((bar) => bar.getAttribute('data-role'))).toEqual(['appfox'])
    expect(within(items[3]!).getByText('Next.js')).toHaveAttribute('data-chosen')
  })

  it('marks nothing on the home page, where no tool can be chosen', () => {
    useBlock.mockReturnValue(block(true))
    renderAt('/?tool=next.js')
    expect(screen.getAllByRole('listitem').some((item) => item.hasAttribute('data-uses'))).toBe(false)
    expect(screen.queryByText('Next.js')).toBeNull()
  })

  it('marks nothing for a tool no one can choose', () => {
    const { axis } = renderAt('/about?tool=TypeScript')
    expect(screen.getAllByRole('listitem').some((item) => item.hasAttribute('data-uses'))).toBe(false)
    expect(axis?.querySelector('[data-lit], [data-dim]')).toBeNull()
  })
})

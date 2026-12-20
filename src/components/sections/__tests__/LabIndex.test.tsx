import { render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LabIndex } from '../lab/LabIndex'

const useBlock = vi.hoisted(() => vi.fn())
const useCollection = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock, useCollection }))

const exhibit = (slug: string, extra: Record<string, string> = {}) => ({
  id: slug,
  slug,
  data: { title: `${slug} title`, line: `${slug} line.`, href: `/lab/${slug}`, poster: `/assets/lab/${slug}-v1.webp`, ...extra },
})

const index = {
  anchorId: 'lab',
  content: {
    sectionLabel: 'Lab',
    title: 'Experiments.',
    description: 'Simulations, 3D and games.',
    groups: { projects: 'Projects', games: 'Games' },
  },
  settings: {},
}

function Where() {
  return <output aria-label="where">{useLocation().pathname}</output>
}

function show(first = true) {
  return render(
    <MemoryRouter initialEntries={['/lab']}>
      <LabIndex blockId="lab" first={first} />
      <Where />
    </MemoryRouter>,
  )
}

describe('LabIndex', () => {
  beforeEach(() => {
    useBlock.mockReturnValue(index)
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  })
  afterEach(() => {
    window.history.replaceState(null, '', '/')
    vi.unstubAllGlobals()
  })

  it('lists every exhibit with a poster under its group, in the agreed order, each a link to its page', () => {
    useCollection.mockReturnValue([
      exhibit('2048', { group: 'games' }),
      exhibit('legal'),
      exhibit('tactile-glitch', { group: 'webgl' }),
      exhibit('camera', { poster: '' }),
      exhibit('thermal', { group: 'projects' }),
    ])
    show()

    expect(screen.getByRole('heading', { level: 1, name: 'Experiments.' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Projects', 'Games'])
    // Version 54 still files tactile-glitch under WebGL, a group the index no longer has.
    expect(screen.queryByText('tactile-glitch title')).toBeNull()
    // A row written before the index had groups is a project.
    const projects = screen.getByRole('region', { name: 'Projects' })
    expect([...projects.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual(['/lab/legal', '/lab/thermal'])
    expect(screen.queryByText('camera title')).toBeNull()
  })

  it('stands the Creative Lab logo beside the title, drawn in the HTML', () => {
    useCollection.mockReturnValue([exhibit('legal')])
    show()
    const logo = screen.getByRole('img', { name: 'Creative Lab' })
    expect(logo.tagName).toBe('svg')
    expect(logo.querySelectorAll('path, rect')).toHaveLength(2)
  })

  it('draws no heading for a group with no exhibit, and steps its headings down below the page’s first section', () => {
    useCollection.mockReturnValue([exhibit('legal'), exhibit('bomber', { group: 'games' })])
    show(false)
    expect(screen.getByRole('heading', { level: 2, name: 'Experiments.' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Projects', 'Games'])
    expect(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)).toEqual(['legal title', 'bomber title'])
  })

  it('takes an old address, /lab/#thermal, on to the exhibit’s page', () => {
    useCollection.mockReturnValue([exhibit('thermal')])
    window.history.replaceState(null, '', '/lab/#thermal')
    show()
    expect(screen.getByRole('status', { name: 'where' })).toHaveTextContent('/lab/thermal')
  })

  it('stays on the index for a hash that names no exhibit, one whose card leads off the site, or one that is not valid encoding', () => {
    useCollection.mockReturnValue([exhibit('thermal', { href: 'https://example.com/thermal' })])
    for (const hash of ['#nothing', '#thermal', '#%E0%A4%A']) {
      window.history.replaceState(null, '', `/lab/${hash}`)
      const { unmount } = show()
      expect(screen.getByRole('status', { name: 'where' })).toHaveTextContent(/^\/lab$/)
      unmount()
    }
  })
})

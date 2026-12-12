import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import en from '@/content/snapshot.en.json'
import ru from '@/content/snapshot.ru.json'
import { NOT_FOUND_PATH } from '@/content/routing'
import { NotFound } from '../NotFound'

const useContent = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useContent }))
vi.mock('@/content/navigation', () => ({
  useNavigation: () => [
    { id: 'work', label: 'Work', href: '/work', page: 'work', external: false, footerOnly: false },
    { id: 'about', label: 'About', href: '/about', page: 'about', external: false, footerOnly: false },
    { id: 'contact', label: 'Contact', href: '/contact', page: 'contact', external: false, footerOnly: false },
  ],
}))

function renderAt(path: string, locale: 'en' | 'ru' = 'en') {
  useContent.mockReturnValue({ locale, isPreview: false, snapshot: (locale === 'en' ? en : ru) as unknown as Snapshot })
  return render(
    <MemoryRouter initialEntries={[path]}>
      <NotFound />
    </MemoryRouter>,
  )
}

const deadEnd = () => document.querySelector('[data-dead-end]')

describe('NotFound', () => {
  it('maps every published page as a link, as 404.html is built', () => {
    renderAt(NOT_FOUND_PATH)
    const map = screen.getAllByRole('list')[0]!
    for (const [name, href] of [
      ['Work', '/work'],
      ['Proof App', '/work/proof'],
      ['NexusRoute', '/demos/nexusroute'],
      ['About', '/about'],
      ['Contact', '/contact'],
    ]) {
      expect(within(map).getByRole('link', { name: new RegExp(`^${name}`) })).toHaveAttribute('href', href)
    }
    expect(deadEnd()).toBeNull()
  })

  it('hangs the demos under Work and the post under Writing', () => {
    renderAt(NOT_FOUND_PATH)
    const work = screen.getByRole('link', { name: /^Work/ }).closest('li')!
    expect(within(work).getByRole('link', { name: /^OmniGrid/ })).toBeInTheDocument()
    const writing = screen.getByRole('link', { name: /^Writing/ }).closest('li')!
    expect(within(writing).getAllByRole('link')).toHaveLength(2)
  })

  it('draws the address the reader asked for as a dead end under the page it was nearest to', () => {
    renderAt('/work/prooof')
    const proof = screen.getByRole('link', { name: /^Proof App/ }).closest('li')!
    expect(deadEnd()).toHaveTextContent('/work/prooof')
    expect(proof).toContainElement(deadEnd() as HTMLElement)
    expect(deadEnd()).toHaveAttribute('aria-hidden', 'true')
  })

  it('maps the Russian pages at their Russian addresses', () => {
    renderAt('/ru/rabota', 'ru')
    expect(screen.getByRole('link', { name: /^Работы/ })).toHaveAttribute('href', '/ru/work')
    expect(screen.getByRole('link', { name: /^Proof App/ })).toHaveAttribute('href', '/ru/work/proof')
    expect(deadEnd()).toHaveTextContent('/ru/rabota')
  })
})

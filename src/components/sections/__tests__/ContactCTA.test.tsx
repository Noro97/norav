import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContactCTA } from '../ContactCTA'

const useBlock = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({
  useBlock,
}))
vi.mock('@/content/useProfile', () => ({
  useProfile: () => ({
    email: 'hi@example.com',
    links: { site: 'https://norav.dev', github: 'https://github.com/example', linkedin: 'https://www.linkedin.com/in/example/', telegram: '' },
  }),
}))

const CONTENT = {
  availability: '',
  label: 'Contact',
  title: "Let's talk.",
  body: 'I work from Yerevan (UTC+4).',
  emailLabel: 'Email me',
  socials: [],
}

function withContent(content: object, settings: object = {}, first = false) {
  useBlock.mockReturnValue({
    content: { ...CONTENT, ...content },
    settings: { email: 'hi@example.com', showAvailability: false, ...settings },
  })
  return render(<ContactCTA blockId="contact" first={first} />)
}

describe('ContactCTA', () => {
  afterEach(() => useBlock.mockReset())

  it('draws no clock, even for saved copy that still has its words (owner, 2026-12-20)', () => {
    withContent({ timeLabel: 'Time in Yerevan', timeAhead: '{gap} ahead of you', timeBehind: '{gap} behind you', timeSame: 'the same as yours' })
    expect(screen.queryByText(/Time in Yerevan/)).toBeNull()
    expect(document.querySelector('time')).toBeNull()
  })

  it("is a section's H2 on the home page and the page's H1 on /contact, with no eyebrow over it (S29)", () => {
    const { unmount } = withContent({})
    expect(screen.getByRole('heading', { level: 2, name: "Let's talk." })).toBeTruthy()
    unmount()
    withContent({}, {}, true)
    expect(screen.getByRole('heading', { level: 1, name: "Let's talk." })).toBeTruthy()
    expect(screen.queryByText('Contact')).toBeNull()
  })

  it('shows the availability only when the setting asks for it', () => {
    const { unmount } = withContent({ availability: 'Open to senior fullstack roles' })
    expect(screen.queryByText('Open to senior fullstack roles')).toBeNull()
    unmount()
    withContent({ availability: 'Open to senior fullstack roles' }, { showAvailability: true })
    expect(screen.getByText('Open to senior fullstack roles')).toBeTruthy()
  })

  it('writes to me through the address alone, with no button that repeats it (owner, 2026-12-20)', () => {
    withContent({})
    const mail = screen.getAllByRole('link').filter((link) => link.getAttribute('href')?.startsWith('mailto:'))
    expect(mail.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([['hi@example.com', 'mailto:hi@example.com']])
  })

  it('draws the CV link only with both its words and its address', () => {
    const { unmount } = withContent({ cvLabel: 'Download the CV (PDF)' })
    expect(screen.queryByRole('link', { name: 'Download the CV (PDF)' })).toBeNull()
    unmount()
    withContent({ cvLabel: 'Download the CV (PDF)' }, { cvHref: '/cv' })
    expect(screen.getByRole('link', { name: 'Download the CV (PDF)' }).getAttribute('href')).toBe('/cv')
  })

  it('lists the profiles from the profile as icons named by their links, opening apart from the site, without an empty Telegram', () => {
    withContent({ socials: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/stale' }] })
    const list = screen.getByRole('list')
    const link = within(list).getByRole('link', { name: 'GitHub' })
    expect(link.getAttribute('href')).toBe('https://github.com/example')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    const links = within(list).getAllByRole('link')
    expect(links.map((each) => each.getAttribute('aria-label'))).toEqual(['GitHub', 'LinkedIn'])
    for (const each of links) {
      expect(each).toHaveTextContent('')
      expect(each).toHaveAttribute('title', each.getAttribute('aria-label'))
      expect(each.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
      // No frame, and light under the pointer: coral can't show on coral (owner, 2026-12-20).
      expect(each.className).not.toMatch(/\bborder\b/)
      expect(each).toHaveClass('hover:text-tertiary-ink')
    }
  })
})

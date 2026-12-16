import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContactCTA } from '../ContactCTA'

const useBlock = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({
  useBlock,
  useContent: () => ({ locale: 'en' }),
}))
vi.mock('@/content/useProfile', () => ({
  useProfile: () => ({
    location: { timezone: 'UTC+4' },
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

  it('draws no time line for copy without its label, as before 0048', () => {
    withContent({})
    expect(screen.queryByText(/Time in Yerevan/)).toBeNull()
  })

  it("draws the time line under the body when the copy has its label, with the profile's zone", () => {
    withContent({ timeLabel: 'Time in Yerevan', timeAhead: '{gap} ahead of you', timeBehind: '{gap} behind you', timeSame: 'the same as yours' })
    const line = screen.getByText(/Time in Yerevan/)
    expect(line.tagName).toBe('P')
    expect(screen.getByText('I work from Yerevan (UTC+4).').nextElementSibling).toBe(line)
    expect(line.querySelector('time')).not.toBeNull()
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

  it('gives the address itself as a link, and the button beside it', () => {
    withContent({})
    expect(screen.getByRole('link', { name: 'hi@example.com' }).getAttribute('href')).toBe('mailto:hi@example.com')
    expect(screen.getByRole('link', { name: 'Email me' }).getAttribute('href')).toBe('mailto:hi@example.com')
  })

  it('draws the CV link only with both its words and its address', () => {
    const { unmount } = withContent({ cvLabel: 'Download the CV (PDF)' })
    expect(screen.queryByRole('link', { name: 'Download the CV (PDF)' })).toBeNull()
    unmount()
    withContent({ cvLabel: 'Download the CV (PDF)' }, { cvHref: '/cv' })
    expect(screen.getByRole('link', { name: 'Download the CV (PDF)' }).getAttribute('href')).toBe('/cv')
  })

  it('lists the profiles from the profile as links that open apart from the site, leaving out an empty Telegram', () => {
    withContent({ socials: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/stale' }] })
    const list = screen.getByRole('list')
    const link = within(list).getByRole('link', { name: 'GitHub' })
    expect(link.getAttribute('href')).toBe('https://github.com/example')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(within(list).getAllByRole('link').map((each) => each.textContent)).toEqual(['GitHub', 'LinkedIn'])
  })
})

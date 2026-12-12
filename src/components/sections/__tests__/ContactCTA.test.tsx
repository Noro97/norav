import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContactCTA } from '../ContactCTA'

const useBlock = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({
  useBlock,
  useContent: () => ({ locale: 'en' }),
}))
vi.mock('@/content/useProfile', () => ({
  useProfile: () => ({ location: { timezone: 'UTC+4' } }),
}))

const CONTENT = {
  availability: '',
  label: 'Contact',
  title: "Let's talk.",
  body: 'I work from Yerevan (UTC+4).',
  emailLabel: 'Email me',
  socials: [],
}

function withContent(content: object) {
  useBlock.mockReturnValue({ content: { ...CONTENT, ...content }, settings: { email: 'hi@example.com', showAvailability: false } })
  return render(<ContactCTA blockId="contact" />)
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
})

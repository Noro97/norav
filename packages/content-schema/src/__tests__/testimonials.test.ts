import { describe, expect, it } from 'vitest'
import { validateBlockContent } from '../blocks'

const section = (quote: Record<string, unknown>) => ({ sectionLabel: '', title: 'What people say', description: '', quotes: [quote] })
const accepts = (quote: Record<string, unknown>) => validateBlockContent('testimonials', section(quote)).ok

describe('a quote in the testimonials block', () => {
  const quote = { quote: 'Shipped in a week.', author: 'A. Reviewer', role: 'CTO' }

  it('may wait for its name and role, which the site needs before it shows the card', () => {
    expect(accepts({ ...quote, author: '', role: '' })).toBe(true)
    expect(accepts({ ...quote, quote: '' })).toBe(false)
  })

  it('links a LinkedIn profile and nothing else', () => {
    expect(accepts(quote)).toBe(true)
    expect(accepts({ ...quote, linkedin: '' })).toBe(true)
    expect(accepts({ ...quote, linkedin: 'https://www.linkedin.com/in/someone/' })).toBe(true)
    expect(accepts({ ...quote, linkedin: 'https://linkedin.com.example.org/in/someone' })).toBe(false)
    expect(accepts({ ...quote, linkedin: 'http://www.linkedin.com/in/someone/' })).toBe(false)
    expect(accepts({ ...quote, linkedin: 'javascript:alert(1)' })).toBe(false)
  })
})

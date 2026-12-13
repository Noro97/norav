import { describe, expect, it } from 'vitest'
import { DEFAULT_THEME, contrastRatio, deriveThemeTokens, themeSchema } from '../theme'

// D5, the owner's pick of 2026-12-13: comp B, "Night portrait".
const NIGHT = { accent: '#FF6A4D', secondary: '#6FD08C', background: '#0F131E' }
// The palette version 31 to 40 published (D5 of 2026-11-22).
const GREEN_ON_NAVY = { accent: '#338316', secondary: '#C32C14', background: '#010123' }

describe('the palette', () => {
  it('paints the accent exactly as given', () => {
    const tokens = deriveThemeTokens({ accent: '#2563eb', secondary: '#22d3ee', background: '#080b16' })
    expect(tokens['--color-crimson-500']).toBe('#2563eb')
    expect(tokens['--color-primary']).toBe('#2563eb')
    expect(tokens['--color-background']).toBe('#080b16')
  })

  it('ships the night portrait', () => {
    expect(DEFAULT_THEME).toEqual(NIGHT)
    const tokens = deriveThemeTokens(DEFAULT_THEME)
    expect(tokens['--color-crimson-500']).toBe('#FF6A4D')
    expect(tokens['--color-background']).toBe('#0F131E')
    expect(tokens['--color-foreground']).toBe('#f1eee8')
  })

  it('derives a scale that darkens in one direction', () => {
    const tokens = deriveThemeTokens(DEFAULT_THEME)
    const lightness = (hex: string) => {
      const n = (i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
      return (Math.max(n(0), n(1), n(2)) + Math.min(n(0), n(1), n(2))) / 2
    }
    const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]
    const values = steps.map((s) => lightness(tokens[`--color-crimson-${s}`]!))
    for (let i = 1; i < values.length; i += 1) {
      expect(values[i]!, `step ${steps[i]} is not darker than ${steps[i - 1]}`).toBeLessThan(values[i - 1]!)
    }
  })

  it('flips the text tones when the background is light', () => {
    const dark = deriveThemeTokens({ accent: '#B51A2B', secondary: '#22d3ee', background: '#0a0a1a' })
    const light = deriveThemeTokens({ accent: '#B51A2B', secondary: '#22d3ee', background: '#f7f7fb' })
    expect(dark['--color-foreground']).toBe('#f1eee8')
    expect(light['--color-foreground']).toBe('#14141c')
    expect(dark['--color-border']).toContain('241, 238, 232')
    expect(light['--color-border']).toContain('0, 0, 0')
    // The pole the neutral alphas mix from flips with them.
    expect(dark['--color-ink']).toBe('#f1eee8')
    expect(light['--color-ink']).toBe('#000000')
  })

  it('keeps the surfaces a light ground had before comp B', () => {
    // Comp B's step and drift are for a dark ground; a light one keeps its own.
    const light = deriveThemeTokens({ accent: '#B51A2B', secondary: '#22d3ee', background: '#f7f7fb' })
    expect(light['--color-card']).toBe('#f4f4fa')
    expect(light['--color-secondary']).toBe('#e5e5ee')
    expect(light['--color-muted']).toBe('#e5e5ee')
  })

  it('refuses anything that is not a six-digit hex', () => {
    expect(themeSchema.safeParse({ accent: 'red', secondary: '#22d3ee', background: '#0a0a1a' }).success).toBe(false)
    expect(themeSchema.safeParse({ accent: '#fff', secondary: '#22d3ee', background: '#0a0a1a' }).success).toBe(false)
    expect(themeSchema.safeParse(DEFAULT_THEME).success).toBe(true)
  })
})

describe('the second accent', () => {
  it('paints the secondary verbatim and builds a scale around it', () => {
    const t = deriveThemeTokens({ accent: '#B51A2B', secondary: '#22d3ee', background: '#0a0a1a' })
    expect(t['--color-cyan-500']).toBe('#22d3ee')
    expect(t['--color-cyan-300']).not.toBe(t['--color-cyan-700'])
  })

  it('stays monotonic for a light accent', () => {
    // A bright cyan sits well above the lightness the ramp is written around.
    // Without anchoring, steps 300 and 400 come out darker than 500 and the
    // scale reads backwards.
    const t = deriveThemeTokens({ accent: '#B51A2B', secondary: '#22d3ee', background: '#0a0a1a' })
    const lum = (hex: string | undefined) =>
      hex === undefined ? Number.NaN : parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16)
    const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]
    for (let i = 1; i < steps.length; i++) {
      expect(lum(t[`--color-cyan-${steps[i]}`])).toBeLessThan(lum(t[`--color-cyan-${steps[i - 1]}`]))
    }
  })

  it('keeps the status colours out of the theme', () => {
    const red = deriveThemeTokens({ accent: '#B51A2B', secondary: '#22d3ee', background: '#0a0a1a' })
    const green = deriveThemeTokens({ accent: '#22c55e', secondary: '#f97316', background: '#0a0a1a' })
    // "Delayed" must stay red even on a green-accented site.
    expect(green['--color-danger']).toBe(red['--color-danger'])
    expect(green['--color-success']).toBe('#22c55e')
  })
})

describe('the night portrait gives comp B', () => {
  const t = deriveThemeTokens(NIGHT)

  it('sets text in the ink and the secondary ink', () => {
    expect(t['--color-foreground']).toBe('#f1eee8')
    expect(t['--color-card-foreground']).toBe('#f1eee8')
    expect(t['--color-muted-foreground']).toBe('#a7abb8')
  })

  it('raises a panel to #171C2A', () => {
    expect(t['--color-muted']).toBe('#171c2a')
    expect(t['--color-secondary']).toBe('#171c2a')
  })

  it('mixes the hairlines and every neutral alpha from the ink', () => {
    expect(t['--color-ink']).toBe('#f1eee8')
    expect(t['--color-border']).toBe('rgba(241, 238, 232, 0.08)')
    expect(t['--color-input']).toBe('rgba(241, 238, 232, 0.06)')
  })

  it('labels the coral in the ground, not in white', () => {
    expect(t['--color-primary-foreground']).toBe('#0F131E')
    expect(t['--color-accent-foreground']).toBe('#0F131E')
    expect(contrastRatio('#FF6A4D', '#0F131E')).toBeCloseTo(6.55, 2)
    expect(contrastRatio('#FF6A4D', '#ffffff')).toBeCloseTo(2.83, 2)
  })

  it('keeps every text tone over 4.5:1 on the ground and the raised panel', () => {
    for (const surface of [t['--color-background']!, t['--color-muted']!]) {
      for (const text of [t['--color-foreground']!, t['--color-muted-foreground']!, t['--color-crimson-400']!, t['--color-crimson-500']!]) {
        expect(contrastRatio(text, surface), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})

describe('green on navy, the palette before it, stays AA', () => {
  const t = deriveThemeTokens(GREEN_ON_NAVY)

  it('keeps white on the green button, the better of the two labels', () => {
    expect(t['--color-primary-foreground']).toBe('#ffffff')
    expect(contrastRatio('#338316', '#ffffff')).toBeCloseTo(4.77, 2)
    expect(contrastRatio('#338316', '#010123')).toBeLessThan(4.77)
  })

  it('keeps the text tones over 4.5:1 on the ground and the raised panel', () => {
    for (const surface of [t['--color-background']!, t['--color-muted']!]) {
      for (const text of [t['--color-foreground']!, t['--color-muted-foreground']!, t['--color-crimson-400']!]) {
        expect(contrastRatio(text, surface), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})

describe('the label on the accent', () => {
  it('is whichever of white and the ground reads better on a dark theme', () => {
    for (const accent of ['#FF6A4D', '#338316', '#22d3ee', '#B51A2B', '#eab308', '#2563eb']) {
      const t = deriveThemeTokens({ accent, secondary: '#6FD08C', background: '#0F131E' })
      const best = Math.max(contrastRatio(accent, '#ffffff'), contrastRatio(accent, '#0F131E'))
      expect(contrastRatio(accent, t['--color-primary-foreground']!), accent).toBeCloseTo(best, 5)
    }
  })

  it('is whichever of white and near-black reads better on a light theme', () => {
    const t = deriveThemeTokens({ accent: '#FF6A4D', secondary: '#6FD08C', background: '#f7f7fb' })
    expect(t['--color-primary-foreground']).toBe('#14141c')
  })
})

describe('contrastRatio', () => {
  it('is the WCAG 2 ratio, the same either way round', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#F1EEE8', '#0F131E')).toBeCloseTo(16.02, 2)
    expect(contrastRatio('#0F131E', '#A7ABB8')).toBeCloseTo(8.09, 2)
    expect(contrastRatio('#6FD08C', '#0F131E')).toBeCloseTo(9.78, 2)
  })
})

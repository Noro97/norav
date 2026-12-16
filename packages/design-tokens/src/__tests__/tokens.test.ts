import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_THEME, deriveThemeTokens } from '@norav/content-schema'
import { describe, expect, it } from 'vitest'
import { generate, readTokens } from '../../scripts/build.mjs'
import { defaults, motion, tokenNames, tokens } from '..'

const ROOT = join(__dirname, '..', '..')

describe('design tokens', () => {
  it('the generated files match the JSON — run `npm run tokens` if this fails', () => {
    const { css, ts } = generate(readTokens())
    expect(readFileSync(join(ROOT, 'src', 'tokens.css'), 'utf8')).toBe(css)
    expect(readFileSync(join(ROOT, 'src', 'index.ts'), 'utf8')).toBe(ts)
  })

  it('every alias points at a token that exists', () => {
    const json = readTokens()
    const seen: string[] = []
    const walk = (node: Record<string, unknown>, path: string[]) => {
      for (const [k, v] of Object.entries(node)) {
        if (k.startsWith('$') || !v || typeof v !== 'object') continue
        const child = v as Record<string, unknown>
        if ('$value' in child) {
          const values = typeof child.$value === 'object' && child.$value && !Array.isArray(child.$value)
            ? Object.values(child.$value as Record<string, unknown>)
            : [child.$value]
          for (const value of values) {
            if (typeof value === 'string' && /^\{[^}]+\}$/.test(value)) seen.push(value.slice(1, -1))
          }
        } else walk(child, [...path, k])
      }
    }
    walk(json, [])
    expect(seen.length).toBeGreaterThan(50)
    for (const ref of seen) {
      let node: unknown = json
      for (const key of ref.split('.')) node = (node as Record<string, unknown>)?.[key]
      expect(node, ref).toBeDefined()
    }
  })

  it('names follow [category]-[property]-[variant][-tier]', () => {
    expect(tokenNames.color.text.primary).toBe('--color-text-primary')
    expect(tokenNames.color.background.accentSubtle).toBe('--color-background-accent-subtle')
    expect(tokenNames.typography.heading.large).toBe('--text-heading-large')
    expect(tokenNames.spacing.gutterX).toBe('--spacing-gutter-x')
    expect(tokens.spacing.gutterX.tablet).toBe('38.4px')
  })

  it('the fluid sizes are evaluated at the three tiers, in order', () => {
    const { mobile, tablet, desktop } = tokens.typography.heading.large.fontSizeAt
    expect([mobile, tablet, desktop]).toEqual(['36px', '36px', '49.9px'])
    expect(tokens.typography.body.regular.fontSizeAt.desktop).toBe('18px')
  })

  it('evaluates a size capped by the screen\'s height at the width\'s term (owner, 2026-12-16)', () => {
    const { mobile, tablet, desktop } = tokens.typography.heading.display.fontSizeAt
    expect([mobile, tablet, desktop]).toEqual(['56px', '56px', '89.6px'])
  })

  it('a default resolves every alias down to a value', () => {
    expect(defaults['--color-text-primary']).toBe('#f1eee8')
    expect(defaults['--color-primary-500']).toBe('#FF6A4D')
    expect(defaults['--color-interactive-subtle']).toBe('color-mix(in srgb, #FF6A4D 10%, transparent)')
  })

  it('the physical defaults are what the default theme derives', () => {
    const derived = deriveThemeTokens(DEFAULT_THEME)
    const physical = Object.fromEntries(Object.entries(defaults).filter(([name]) => name in derived))
    expect(Object.keys(physical).sort()).toEqual(Object.keys(derived).sort())
    expect(physical).toEqual(derived)
  })

  describe('motion', () => {
    const css = () => readFileSync(join(ROOT, 'src', 'tokens.css'), 'utf8')

    it('gives code numbers, since WAAPI and timers take no var()', () => {
      expect(motion.duration).toEqual({ instant: 100, quick: 150, base: 300, slow: 500 })
      expect(motion.easing).toEqual({ arrive: 'cubic-bezier(0.22, 1, 0.36, 1)', linear: 'linear' })
      expect(motion.reveal).toEqual({ rise: 8, step: 60, steps: 4 })
    })

    it('puts every value on :root under its own name', () => {
      expect(css()).toMatch(/--motion-duration-instant: 100ms;/)
      expect(css()).toMatch(/--motion-duration-slow: 500ms;/)
      expect(css()).toMatch(/--motion-easing-arrive: cubic-bezier\(0\.22, 1, 0\.36, 1\);/)
      expect(css()).toMatch(/--motion-easing-linear: linear;/)
      expect(css()).toMatch(/--motion-reveal-rise: 8px;/)
      expect(css()).toMatch(/--motion-reveal-step: 60ms;/)
      expect(tokenNames.motion.duration.quick).toBe('--motion-duration-quick')
      expect(defaults['--motion-easing-arrive']).toBe('cubic-bezier(0.22, 1, 0.36, 1)')
    })

    it('gives Tailwind `duration-quick` and `ease-arrive`, aliasing the same variables', () => {
      expect(css()).toMatch(/--transition-duration-quick: var\(--motion-duration-quick\);/)
      expect(css()).toMatch(/--ease-arrive: var\(--motion-easing-arrive\);/)
    })
  })

  describe('type (D5, comp B)', () => {
    const css = () => readFileSync(join(ROOT, 'src', 'tokens.css'), 'utf8')

    it('sets headings in Sofia Sans Extra Condensed and text in Sofia Sans, each before its fallback face', () => {
      expect(css()).toMatch(/--font-display: 'Sofia Sans Extra Condensed', 'Sofia Sans Extra Condensed Fallback', 'Sofia Sans Extra Condensed Scaled Fallback', system-ui, sans-serif;/)
      expect(css()).toMatch(/--font-sans: 'Sofia Sans', 'Sofia Sans Fallback', system-ui, sans-serif;/)
      expect(css()).toMatch(/--font-mono: 'JetBrains Mono', ui-monospace, monospace;/)
    })

    it('has the five weights comp B sets, black at 800 and nothing at 900', () => {
      expect(css()).toMatch(/--font-weight-normal: 400;/)
      expect(css()).toMatch(/--font-weight-medium: 500;/)
      expect(css()).toMatch(/--font-weight-semibold: 600;/)
      expect(css()).toMatch(/--font-weight-bold: 700;/)
      expect(css()).toMatch(/--font-weight-black: 800;/)
      expect(css()).not.toMatch(/--font-weight-[a-z]+: 900;/)
    })

    it('gives each heading role its size, leading and tracking', () => {
      expect(css()).toMatch(/--text-heading-display: clamp\(3\.5rem, min\(7vw, 10\.5svh\), 7rem\);\s+--text-heading-display--line-height: 0\.84;\s+--text-heading-display--letter-spacing: -0\.005em;/)
      expect(css()).toMatch(/--text-heading-thesis: clamp\(2rem, min\(2\.8vw, 4\.6svh\), 2\.75rem\);\s+--text-heading-thesis--line-height: 1;/)
      expect(css()).toMatch(/--text-heading-large: clamp\(2\.25rem, min\(3\.9vw, 6\.4svh\), 3\.5rem\);\s+--text-heading-large--line-height: 0\.95;/)
      expect(css()).toMatch(/--text-heading-company: clamp\(2\.25rem, min\(3\.4vw, 5\.6svh\), 3rem\);\s+--text-heading-company--line-height: 0\.9;/)
      expect(css()).toMatch(/--text-body-regular: 1\.125rem;\s+--text-body-regular--line-height: 1\.6;\s+--text-body-regular--letter-spacing: 0\.005em;/)
    })

    it('writes no per-property typography variables, which nothing read', () => {
      expect(css()).not.toMatch(/--typography-/)
    })

    // 700 has no class: the lint names four weights. A heading size carries its own instead,
    // so `text-heading-large` alone is comp B's 700, and `font-black` beside it still wins.
    it('gives each heading size its own weight, which Tailwind sets with the size', () => {
      expect(css()).toMatch(/--text-heading-display--letter-spacing: -0\.005em;\s+--text-heading-display--font-weight: 800;/)
      expect(css()).toMatch(/--text-heading-large--letter-spacing: 0;\s+--text-heading-large--font-weight: 700;/)
      expect(css()).toMatch(/--text-heading-medium--font-weight: 700;/)
      expect(css()).toMatch(/--text-heading-small--font-weight: 700;/)
      expect(css()).toMatch(/--text-heading-thesis--font-weight: 600;/)
      expect(css()).toMatch(/--text-heading-company--font-weight: 800;/)
    })

    it('leaves text sizes without a weight, so a run inside bold text stays bold', () => {
      expect(css()).not.toMatch(/--text-(body-[a-z]+|caption|label|button)--font-weight/)
    })

    // Comp B's buttons are Sofia Sans at 700, which has no class: the lint names four weights.
    it('gives a button its own type role, comp B\'s 700 at 1rem', () => {
      expect(css()).toMatch(/--text-button: 1rem;\s+--text-button--line-height: 1;\s+--text-button--letter-spacing: 0\.01em;/)
      expect(css()).toMatch(
        /@utility type-button \{\s+font-family: var\(--font-sans\);\s+font-size: var\(--text-button\);\s+line-height: var\(--text-button--line-height\);\s+letter-spacing: var\(--text-button--letter-spacing\);\s+font-weight: var\(--font-weight-bold\);\s+\}/,
      )
      expect(tokens.typography.button).toMatchObject({ fontFamily: 'var(--font-sans)', fontSize: 'var(--text-button)', fontWeight: 700 })
      expect(tokenNames.typography.button).toBe('--text-button')
    })
  })

  describe('the page grid (D5, comp B)', () => {
    const css = () => readFileSync(join(ROOT, 'src', 'tokens.css'), 'utf8')

    it('makes the page comp B\'s 1440 px with its gutters, as Tailwind\'s `max-w-page`', () => {
      expect(css()).toMatch(/@theme \{[^}]*--container-page: 1440px;/)
      expect(tokens.layout.page).toEqual({ css: 'var(--container-page)', px: 1440 })
    })

    it('runs the content to the page less its two gutters, as Tailwind\'s `max-w-content`', () => {
      expect(css()).toMatch(/@theme \{[^}]*--container-content: calc\(var\(--container-page\) - 2 \* var\(--spacing-gutter-x\)\);/)
    })

    it('splits the content into twelve columns with a gap that grows with the viewport', () => {
      expect(css()).toMatch(/:root \{[^}]*--grid-columns: 12;/)
      expect(css()).toMatch(/--spacing-grid-gap: clamp\(16px, 2vw, 24px\);/)
      expect(tokens.layout.columns).toBe(12)
      expect(tokens.spacing.gridGap).toEqual({ css: 'var(--spacing-grid-gap)', mobile: '16px', tablet: '16px', desktop: '24px' })
    })
  })

  describe('spacing and radius (D5, comp B)', () => {
    const css = () => readFileSync(join(ROOT, 'src', 'tokens.css'), 'utf8')

    it('puts the fluid spacings in Tailwind\'s theme as clamps, with no tier switching', () => {
      expect(css()).toMatch(/--spacing-gutter-x: clamp\(20px, 5vw, 80px\);/)
      expect(css()).toMatch(/--spacing-section-y: clamp\(64px, min\(7\.5vw, 12svh\), 120px\);/)
      expect(css()).not.toMatch(/--spacing-gutter-x: var\(--spacing-gutter-x-/)
    })

    it('evaluates each fluid spacing at the three tiers for code', () => {
      expect(tokens.spacing.sectionY).toEqual({ css: 'var(--spacing-section-y)', mobile: '64px', tablet: '64px', desktop: '96px' })
      expect(defaults['--spacing-gutter-x-mobile']).toBe('20px')
    })

    it('rounds a button by 6 px and a panel by 10 px', () => {
      expect(css()).toMatch(/--radius-md: 6px;/)
      expect(css()).toMatch(/--radius-lg: 10px;/)
    })
  })

  it('the roles alias the physical names the CMS writes, never the other way', () => {
    const css = readFileSync(join(ROOT, 'src', 'tokens.css'), 'utf8')
    expect(css).toMatch(/--color-primary-500: var\(--color-crimson-500\)/)
    expect(css).toMatch(/--color-tertiary-ink: var\(--color-ink\)/)
    expect(css).not.toMatch(/--color-crimson-500: var\(/)
  })
})

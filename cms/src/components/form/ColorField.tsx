'use client'

import { contrastRatio, DEFAULT_THEME, HEX_COLOR } from '@norav/content-schema'

/** What a contrast ratio is good for, in the terms WCAG uses. */
export function contrastVerdict(ratio: number): string {
  if (ratio >= 7) return 'reads as body text, even small'
  if (ratio >= 4.5) return 'reads as body text'
  if (ratio >= 3) return 'enough for large text and shapes, not body text'
  return 'too faint for text; a decoration at most'
}

/**
 * A colour as `#rrggbb`: the browser's picker beside the code, and how it
 * reads on the page's ground, so a colour chosen for words is one people can read.
 */
export function ColorField({
  id,
  value,
  disabled,
  invalid,
  describedBy,
  ground = DEFAULT_THEME.background,
  onChange,
}: {
  id: string
  value: string
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  /** What the colour sits on. The page's ground unless a field says otherwise. */
  ground?: string
  onChange: (next: string) => void
}) {
  const valid = HEX_COLOR.test(value)
  const ratio = valid ? contrastRatio(value, ground) : null
  return (
    <div className="color-field">
      <input
        type="color"
        className="color-swatch"
        aria-label="Pick a colour"
        value={valid ? value.toLowerCase() : '#000000'}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      <input
        id={id}
        className="input input-mono"
        type="text"
        value={value}
        placeholder="#ff6a4d"
        spellCheck={false}
        maxLength={7}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={[describedBy, `${id}-contrast`].filter(Boolean).join(' ')}
        onChange={(event) => onChange(event.target.value.trim())}
      />
      <p id={`${id}-contrast`} className="field-help color-contrast" data-low={ratio !== null && ratio < 4.5 ? true : undefined}>
        {ratio === null ? (
          'A colour such as #ff6a4d.'
        ) : (
          <>
            <span className="mono">{ratio.toFixed(1)}:1</span> on the page’s ground: {contrastVerdict(ratio)}.
          </>
        )}
      </p>
    </div>
  )
}

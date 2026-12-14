'use client'

/**
 * The code step of signing in: six digits from the app, or a recovery code
 * behind a switch. The form around it submits.
 */
export function CodeField({
  id,
  value,
  recovery,
  onChange,
  onToggle,
}: {
  id: string
  value: string
  recovery: boolean
  onChange: (next: string) => void
  onToggle: () => void
}) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {recovery ? 'Recovery code' : 'Code from your authenticator app'}
      </label>
      <input
        id={id}
        className="input input-mono code-input"
        inputMode={recovery ? 'text' : 'numeric'}
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={recovery ? 24 : 8}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={`${id}-help`}
        data-autofocus
        autoFocus
        required
      />
      <p className="field-help">
        <span id={`${id}-help`}>
          {recovery ? 'One of the codes you saved when you turned this on. Each works once.' : 'Six digits. A new one every 30 seconds.'}
        </span>{' '}
        <button
          type="button"
          className="audit-link"
          onClick={() => {
            onToggle()
            document.getElementById(id)?.focus()
          }}
        >
          {recovery ? 'Use the app instead' : 'Use a recovery code'}
        </button>
      </p>
    </div>
  )
}

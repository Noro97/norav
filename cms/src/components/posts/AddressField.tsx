'use client'

import { useState, type KeyboardEvent } from 'react'
import { slugify } from '@/lib/post-html'

/**
 * A post's address. The form saves on its own while someone types, and an
 * address half typed is not one the post should ever have, so it takes the
 * new one only when the person is done: on leaving the field, Enter or ⌘S.
 */
export function AddressField({
  slug,
  disabled,
  onChange,
}: {
  slug: string
  disabled: boolean
  onChange: (slug: string) => void
}) {
  const [typed, setTyped] = useState<string | null>(null)

  function finish() {
    if (typed === null) return
    const tidy = slugify(typed)
    setTyped(null)
    if (tidy && tidy !== slug) onChange(tidy)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const saving = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's'
    // Before the screen's own ⌘S, which hears the key after this field does.
    if (event.key === 'Enter' || saving) finish()
    if (event.key === 'Escape') setTyped(null)
  }

  return (
    <div className="field">
      <label className="field-label" htmlFor="post-slug">
        Address
      </label>
      <input
        id="post-slug"
        className="input input-mono"
        value={typed ?? slug}
        onChange={(event) => setTyped(event.target.value)}
        onBlur={finish}
        onKeyDown={onKeyDown}
        aria-describedby="post-slug-help"
        spellCheck={false}
        disabled={disabled}
      />
      <p className="field-help" id="post-slug-help">
        Changing it moves the post. If it’s on the site, its old address sends readers on to the new one.
      </p>
    </div>
  )
}

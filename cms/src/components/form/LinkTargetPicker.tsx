'use client'

import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api-client'
import { ROOT_SLUG } from '@/lib/pages'
import { pagePath, useAdmin } from '../shell/admin-context'

/**
 * Where a link goes: a page of this site and, if it should land on one, a
 * section of it, picked from the ones that exist, or an address typed by hand.
 * A picked page is written as its path (`/work`, `/work#case-studies`), the form the
 * link rule (`linkTarget`) takes, so the stored value reads the same either way.
 */

export interface PageAnchor {
  anchor: string
  type: string
}

const anchorCache = new Map<string, Promise<PageAnchor[]>>()

/** The anchors on a page, read once per page while the admin is open. */
export function loadAnchors(slug: string): Promise<PageAnchor[]> {
  const cached = anchorCache.get(slug)
  if (cached) return cached
  const loading = apiFetch(`/api/admin/pages/${slug}`)
    .then((response) => (response.ok ? response.json() : null))
    .then((body) => {
      const blocks = (body?.data?.blocks ?? []) as { type: string; anchor_id: string | null }[]
      return blocks.flatMap((block) => (block.anchor_id ? [{ anchor: block.anchor_id, type: block.type }] : []))
    })
    .catch(() => {
      anchorCache.delete(slug)
      return []
    })
  anchorCache.set(slug, loading)
  return loading
}

/** Forgets what was read, after a section's anchor changes. */
export function forgetAnchors(slug?: string) {
  if (slug) anchorCache.delete(slug)
  else anchorCache.clear()
}

const slugOfPath = (path: string) => (path === '/' ? ROOT_SLUG : path.slice(1))

/** Splits an href into a known page and an anchor on it, when it is one. */
export function readTarget(href: string, slugs: readonly string[]): { slug: string; anchor: string } | null {
  const match = /^(\/[^#?\s]*)(?:#([\w-]+))?$/.exec(href)
  if (!match) return null
  const slug = slugOfPath(match[1]!)
  return slugs.includes(slug) ? { slug, anchor: match[2] ?? '' } : null
}

export function writeTarget(slug: string, anchor: string): string {
  return `${pagePath(slug)}${anchor ? `#${anchor}` : ''}`
}

const TYPED = '\u0000typed'

export function LinkTargetPicker({
  id,
  label,
  value,
  disabled,
  invalid,
  describedBy,
  onChange,
}: {
  id: string
  /** Where no `<label>` names the list, its name. */
  label?: string
  value: string
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  onChange: (href: string) => void
}) {
  const { pages, definitions } = useAdmin()
  const slugs = pages.map((page) => page.slug)
  const target = readTarget(value, slugs)
  // Typing is a mode of its own: an address that happens to start like a page
  // path mid-word must not snap the field into the page picker.
  const [typing, setTyping] = useState(() => value !== '' && !target)
  const mode = typing || (value !== '' && !target) ? TYPED : (target?.slug ?? '')
  const [anchors, setAnchors] = useState<PageAnchor[] | null>(null)
  const labelOf = (type: string) => definitions.find((definition) => definition.type === type)?.label ?? type

  const pickedSlug = mode === TYPED ? '' : mode
  useEffect(() => {
    if (!pickedSlug) return
    let live = true
    setAnchors(null)
    void loadAnchors(pickedSlug).then((found) => {
      if (live) setAnchors(found)
    })
    return () => {
      live = false
    }
  }, [pickedSlug])

  const anchorMissing = Boolean(target?.anchor && anchors && !anchors.some((each) => each.anchor === target.anchor))

  return (
    <div className="link-target">
      <select
        id={id}
        aria-label={label}
        className="input input-mono"
        value={mode}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          const next = event.target.value
          if (next === TYPED) {
            setTyping(true)
            return
          }
          setTyping(false)
          onChange(next ? writeTarget(next, '') : '')
        }}
      >
        <option value="">No link</option>
        <optgroup label="A page of this site">
          {pages.map((page) => (
            <option key={page.slug} value={page.slug}>
              {pagePath(page.slug)}
            </option>
          ))}
        </optgroup>
        <option value={TYPED}>An address I type…</option>
      </select>

      {mode === TYPED ? (
        <input
          className="input input-mono"
          type="text"
          aria-label="Address"
          value={value}
          placeholder="https://… or /path or #anchor"
          spellCheck={false}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value.trim())}
        />
      ) : (
        pickedSlug && (
          <select
            className="input input-mono"
            aria-label="Section on that page"
            value={anchorMissing ? '' : (target?.anchor ?? '')}
            disabled={disabled || anchors === null}
            onChange={(event) => onChange(writeTarget(pickedSlug, event.target.value))}
          >
            <option value="">The top of the page</option>
            {(anchors ?? []).map((each) => (
              <option key={each.anchor} value={each.anchor}>
                #{each.anchor} · {labelOf(each.type)}
              </option>
            ))}
          </select>
        )
      )}
      {anchorMissing && (
        <p className="field-error">#{target?.anchor} is no longer a section on {pagePath(pickedSlug)}. Choose one.</p>
      )}
    </div>
  )
}

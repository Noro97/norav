'use client'

import { useEffect, useState } from 'react'
import type { Locale, Snapshot, SnapshotBlock } from '@norav/content-schema'
import type { CopyScope } from '@/lib/publish-copy'
import { apiFetch, send } from '@/lib/api-client'
import { dateTime } from '@/lib/format'
import { pagePath } from '../shell/admin-context'
import { Dialog } from '../ui/Dialog'
import { Notice, type Feedback } from '../ui/feedback'
import { Skeleton } from '../ui/screen'
import { CopyIcon } from '../ui/icons'
import { CopyDialog } from './CopyDialog'

interface Content {
  version: number
  publishedAt: string
  note: string | null
  locales: Partial<Record<Locale, Snapshot>>
}

interface Line {
  path: string
  text: string
}

const SHOWN = 600

/** A card a reference resolved to: its title says what it points at. */
const isCard = (value: unknown): value is { ref: string; title?: string } =>
  Boolean(value && typeof value === 'object' && typeof (value as { ref?: unknown }).ref === 'string')

/** A section's content as lines to read: one per field that holds something. */
function lines(value: unknown, path = ''): Line[] {
  if (value === null || value === undefined || value === '') return []
  if (isCard(value)) return [{ path, text: `→ ${value.title || value.ref}` }]
  if (Array.isArray(value)) return value.flatMap((item, at) => lines(item, path ? `${path}.${at}` : `${at}`))
  if (typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => lines(item, path ? `${path}.${key}` : key))
  }
  const text = String(value)
  return [{ path, text: text.length > SHOWN ? `${text.slice(0, SHOWN)}…` : text }]
}

const blockLabel = (block: SnapshotBlock) => (block.anchorId ? `${block.type} #${block.anchorId}` : block.type)

/**
 * An old version as the site received it: its pages and their sections, field
 * by field, in either language. Nothing here changes anything; copying a page
 * or a section into the drafts asks first.
 */
export function VersionBrowser({
  version,
  onClose,
  onCopied,
}: {
  version: number
  onClose: () => void
  onCopied: (feedback: Feedback) => void
}) {
  const [content, setContent] = useState<Content | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [locale, setLocale] = useState<Locale>('en')
  const [slug, setSlug] = useState<string | null>(null)
  const [copying, setCopying] = useState<{ scope: CopyScope; label: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    void send(() => apiFetch(`/api/admin/publications/${version}/content`)).then(({ response, body }) => {
      if (cancelled) return
      if (!response?.ok) setError(body?.error?.message ?? 'This version did not load.')
      else setContent(body?.data as unknown as Content)
    })
    return () => {
      cancelled = true
    }
  }, [version])

  const doc = content?.locales[locale] ?? content?.locales.en
  const pages = doc?.pages ?? []
  const page = pages.find((candidate) => candidate.slug === slug) ?? pages[0]
  const seo = page ? lines(page.seo) : []

  if (copying) {
    return (
      <CopyDialog
        version={version}
        scope={copying.scope}
        label={copying.label}
        onClose={() => setCopying(null)}
        onCopied={onCopied}
      />
    )
  }

  return (
    <Dialog
      wide
      title={`Version ${version}`}
      subtitle={
        content
          ? `Published ${dateTime(content.publishedAt)}${content.note ? `: ${content.note}` : ''}. Read-only.`
          : 'Loading…'
      }
      onClose={onClose}
    >
      {error && <Notice kind="err">{error}</Notice>}
      {!content || !page ? (
        !error && <Skeleton lines={3} />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label className="field min-w-0 flex-1">
              <span className="field-label">Page</span>
              <select className="input input-mono" value={page.slug} onChange={(event) => setSlug(event.target.value)}>
                {pages.map((candidate) => (
                  <option key={candidate.slug} value={candidate.slug}>
                    {pagePath(candidate.slug)} · {candidate.blocks.length} {candidate.blocks.length === 1 ? 'section' : 'sections'}
                  </option>
                ))}
              </select>
            </label>
            <div className="segmented" role="group" aria-label="Language">
              {(Object.keys(content.locales) as Locale[]).map((code) => (
                <button key={code} type="button" aria-pressed={code === locale} onClick={() => setLocale(code)}>
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setCopying({ scope: { kind: 'page', slug: page.slug }, label: pagePath(page.slug) })}
            >
              <CopyIcon />
              Copy this page into the drafts…
            </button>
          </div>

          {seo.length > 0 && (
            <section className="browse-block" aria-label="Search listing">
              <h3 className="label-mono m-0">Search listing</h3>
              <dl className="browse-fields">
                {seo.map((line) => (
                  <div key={line.path}>
                    <dt className="mono faint">{line.path}</dt>
                    <dd>{line.text}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <ol className="m-0 grid list-none gap-3 p-0" aria-label={`Sections of ${pagePath(page.slug)}`}>
            {page.blocks.map((block) => (
              <li key={block.id} className="browse-block">
                <div className="change-head">
                  <strong className="mono text-tertiary-fg" style={{ fontSize: '0.875rem' }}>
                    {blockLabel(block)}
                  </strong>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setCopying({ scope: { kind: 'section', blockId: block.id }, label: `the ${block.type} section` })}
                  >
                    <CopyIcon />
                    Copy into the drafts…
                  </button>
                </div>
                <dl className="browse-fields">
                  {lines(block.content).map((line) => (
                    <div key={line.path}>
                      <dt className="mono faint">{line.path}</dt>
                      <dd>{line.text}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ol>
        </>
      )}
    </Dialog>
  )
}

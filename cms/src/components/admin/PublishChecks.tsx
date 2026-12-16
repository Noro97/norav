'use client'

import type { CSSProperties } from 'react'
import type { ContentLimit, Locale } from '@norav/content-schema'
import type { WorkspaceView } from '@/lib/admin-route'
import type { ChunkSize, ContentBudget } from '@/lib/content-budget'
import type { AltWarning } from '@/lib/media-alt'
import type { TranslationWarning, WarningArea } from '@/lib/translation-warnings'

/**
 * What the publish dialog checks besides the content itself: how close each
 * language's copy is to the site's size limits, where a translation is
 * behind English, and which pictures nobody has described.
 */

const LANGUAGE: Record<Locale, string> = { en: 'English', ru: 'Russian' }
const kb = (bytes: number) => `${(bytes / 1000).toFixed(1)}`
const percent = (share: number) => `${Math.round(share * 100)}%`

type Level = 'ok' | 'warn' | 'over'

function levelOf(share: number, warnAt: number): Level {
  if (share > 1) return 'over'
  return share >= warnAt ? 'warn' : 'ok'
}

function Bar({ size, limit, label, warnAt }: { size: number; limit: number; label: string; warnAt: number }) {
  const share = size / limit
  const level = levelOf(share, warnAt)
  return (
    <div className="budget-bar" data-level={level}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="mono faint">{label}</span>
        <span className="mono">
          {kb(size)} <span className="faint">of {kb(limit)} KB</span> · {percent(share)}
        </span>
      </div>
      <div
        className="budget-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={size}
        aria-valuetext={`${kb(size)} of ${kb(limit)} KB, ${percent(share)}`}
      >
        <span className="budget-fill" style={{ '--share': Math.min(share, 1) } as CSSProperties} />
      </div>
    </div>
  )
}

interface Part {
  key: string
  locale: Locale
  /** The shell, or the page whose chunk this is. */
  name: string
  size: ChunkSize
  limit: ContentLimit
}

/** What the meter draws for a language: its shell, and its page nearest the limit. */
function partsOf(budget: ContentBudget): Part[] {
  return budget.locales.flatMap((size) => {
    const page = size.pages[0]
    return [
      { key: `${size.locale}:shell`, locale: size.locale, name: 'shell', size: size.shell, limit: budget.limit.shell },
      ...(page
        ? [{ key: `${size.locale}:${page.slug}`, locale: size.locale, name: page.slug, size: page, limit: budget.limit.page }]
        : []),
    ]
  })
}

const shareOf = (part: Part) => Math.max(part.size.raw / part.limit.raw, part.size.gzip / part.limit.gzip)

/** Each language's next shell and largest page against the site's limits, raw and gzipped. */
export function BudgetMeter({ budget }: { budget: ContentBudget }) {
  const parts = partsOf(budget)
  const nearest = parts.reduce<Part | null>((worst, part) => (!worst || shareOf(part) > shareOf(worst) ? part : worst), null)
  const level = nearest ? levelOf(shareOf(nearest), budget.warnAt) : 'ok'

  return (
    <section className="grid gap-3" aria-label="Content budget">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="label-mono m-0">Content budget</h3>
        {nearest && level === 'warn' && (
          <span className="badge badge-warn">
            {LANGUAGE[nearest.locale]} {nearest.name} at {percent(shareOf(nearest))}
          </span>
        )}
        {level === 'over' && <span className="badge badge-danger">Over the limit</span>}
      </div>
      <div className="budget">
        {parts.map((part, index) => (
          <div key={part.key} className="budget-row">
            <strong className="mono text-tertiary-fg">
              {parts[index - 1]?.locale === part.locale ? '' : part.locale.toUpperCase()}
            </strong>
            <Bar size={part.size.raw} limit={part.limit.raw} label={`${part.name} · raw`} warnAt={budget.warnAt} />
            <Bar size={part.size.gzip} limit={part.limit.gzip} label={`${part.name} · gzip`} warnAt={budget.warnAt} />
          </div>
        ))}
      </div>
      <p className="field-help m-0">
        {level === 'over'
          ? 'Past the limit the site’s size check fails, so this publish is held back. Cut some copy, or raise the budget first.'
          : level === 'warn'
            ? `Past ${percent(budget.warnAt)} of the budget. The site’s size check fails over 100%.`
            : 'A page loads its language’s shell and its own copy: here the shell, and the largest page. The site’s size check fails over 100%.'}
      </p>
    </section>
  )
}

/** Where a warning is fixed, as an admin screen. */
export function viewOfArea(area: WarningArea): WorkspaceView {
  if (area.kind === 'page') return { kind: 'page', slug: area.slug }
  if (area.key === 'posts') return { kind: 'posts' }
  return { kind: 'collection', key: area.key }
}

function reasons(warning: TranslationWarning, liveVersion: number | null): string[] {
  const fields = (count: number) => `${count} ${count === 1 ? 'field' : 'fields'}`
  const places = (count: number) => `${count} ${count === 1 ? 'place' : 'places'}`
  return [
    warning.stale && 'marked behind English',
    warning.untranslated > 0 && `${fields(warning.untranslated)} still in English`,
    warning.drifted > 0 &&
      `English changed in ${places(warning.drifted)}${liveVersion ? ` since v${liveVersion}` : ''}, the translation didn’t`,
  ].filter((reason): reason is string => Boolean(reason))
}

/** Translations behind English, grouped by page or collection, each a way to the section. */
export function TranslationWarnings({
  warnings,
  liveVersion,
  onOpen,
}: {
  warnings: TranslationWarning[]
  liveVersion: number | null
  onOpen: (view: WorkspaceView) => void
}) {
  if (warnings.length === 0) return null
  const groups = new Map<string, TranslationWarning[]>()
  for (const warning of warnings) groups.set(warning.heading, [...(groups.get(warning.heading) ?? []), warning])
  const languages = [...new Set(warnings.map((warning) => LANGUAGE[warning.locale]))].join(' and ')

  return (
    <details className="translation-warnings" open={warnings.length <= 6}>
      <summary>
        <span className="label-mono">Translations</span>
        <span className="badge badge-warn">
          {warnings.length} {warnings.length === 1 ? 'section' : 'sections'} behind
        </span>
      </summary>
      <p className="field-help m-0">
        {languages} {warnings.length === 1 ? 'is' : 'are'} behind English here. This doesn’t stop the publish: where a
        translation is missing, the site shows the English.{' '}
        <button type="button" className="row-link" onClick={() => onOpen({ kind: 'translations' })}>
          Open Translations
        </button>
      </p>
      <ul className="changes">
        {[...groups.entries()].map(([heading, items]) => (
          <li key={heading} className="change-area">
            <div className="change-head">
              <strong className="mono text-tertiary-fg" style={{ fontSize: '0.875rem' }}>
                {heading}
              </strong>
              <button type="button" className="row-link" onClick={() => onOpen(viewOfArea(items[0]!.area))}>
                Open
              </button>
            </div>
            <ul className="change-lines">
              {items.map((warning) => (
                <li key={warning.id} className="change-line">
                  <span>
                    <span className="text-tertiary-fg">{warning.label}</span>{' '}
                    <span className="mono faint">{warning.locale.toUpperCase()}</span>
                  </span>
                  <span className="faint">{reasons(warning, liveVersion).join('; ')}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Pictures the publication shows with no alt text in a language, each a way to its file. */
export function AltWarnings({
  warnings,
  onOpen,
}: {
  warnings: AltWarning[]
  onOpen: (view: WorkspaceView) => void
}) {
  if (warnings.length === 0) return null
  return (
    <details className="translation-warnings" open={warnings.length <= 4}>
      <summary>
        <span className="label-mono">Alt text</span>
        <span className="badge badge-warn">
          {warnings.length} {warnings.length === 1 ? 'picture' : 'pictures'} undescribed
        </span>
      </summary>
      <p className="field-help m-0">
        Nothing says what these show, for someone who can’t see them: neither the content beside them nor the file in
        the library. This doesn’t stop the publish.
      </p>
      <ul className="changes">
        {warnings.map((warning) => (
          <li key={warning.id} className="change-area">
            <div className="change-head">
              <strong className="text-tertiary-fg" style={{ fontSize: '0.875rem' }}>
                {warning.name || 'Untitled file'}
              </strong>
              <span className="mono faint">{warning.locales.map((locale) => locale.toUpperCase()).join(' ')}</span>
              <button type="button" className="row-link" onClick={() => onOpen({ kind: 'media', id: warning.id })}>
                Describe
              </button>
            </div>
            <p className="mono faint m-0" style={{ fontSize: '0.75rem' }}>
              {warning.places.join(', ')}
            </p>
          </li>
        ))}
      </ul>
    </details>
  )
}

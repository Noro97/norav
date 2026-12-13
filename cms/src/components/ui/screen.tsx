'use client'

import { useEffect, type ReactNode } from 'react'
import type { Locale } from '@norav/content-schema'
import type { ChangeArea } from '@/lib/publish-restore'

/** Where you are, and what you can do here. Sticks while the screen scrolls. */
export function ScreenBar({
  crumbs,
  lead,
  children,
}: {
  crumbs: string[]
  /** Before the trail: the phone's way back to a list. */
  lead?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="screen-bar">
      {lead}
      <nav aria-label="You are here" className="min-w-0 flex-1">
        <ol className="crumbs">
          {crumbs.map((crumb, index) => (
            <li key={`${index}:${crumb}`} aria-current={index === crumbs.length - 1 ? 'page' : undefined}>
              {crumb}
            </li>
          ))}
        </ol>
      </nav>
      <div className="screen-actions">{children}</div>
    </div>
  )
}

/** The screen's subject, named large, with a sentence and its facts under it. */
export function ScreenHead({
  title,
  lede,
  meta,
  aside,
}: {
  title: ReactNode
  lede?: ReactNode
  meta?: ReactNode
  aside?: ReactNode
}) {
  return (
    <header className="screen-head">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <h1 className="screen-title min-w-0">{title}</h1>
        {aside}
      </div>
      {lede && <p className="screen-lede">{lede}</p>}
      {meta && <div className="screen-meta">{meta}</div>}
    </header>
  )
}

/** The language being edited. A dot marks a translation the source has outrun. */
export function LocaleSwitch({
  locales,
  locale,
  stale,
  onChange,
}: {
  locales: readonly Locale[]
  locale: Locale
  stale?: (code: Locale) => boolean
  onChange: (next: Locale) => void
}) {
  return (
    <div className="segmented" role="tablist" aria-label="Language">
      {locales.map((code) => (
        <button
          key={code}
          role="tab"
          type="button"
          aria-selected={code === locale}
          onClick={() => onChange(code)}
          title={stale?.(code) ? 'The source changed since this was translated' : undefined}
        >
          {code.toUpperCase()}
          {stale?.(code) && <span className="stale-mark" aria-label="needs an update" />}
        </button>
      ))}
    </div>
  )
}

const KIND: Record<ChangeArea['kind'], string> = { added: 'new', removed: 'goes away', changed: '' }

/** What a publish or a restore changes, one block per page or setting. */
export function ChangeList({
  areas,
  firstPublish,
  verbs,
}: {
  areas: ChangeArea[]
  firstPublish?: boolean
  /** What an added or removed area is called here: a restore brings a page back, it isn't new. */
  verbs?: Partial<Record<'added' | 'removed', string>>
}) {
  const kind = { ...KIND, ...verbs }
  return (
    <ul className="changes">
      {areas.map((area) => (
        <li key={area.label} className="change-area">
          <div className="change-head">
            <strong className="mono text-tertiary-fg" style={{ fontSize: '0.875rem' }}>
              {firstPublish && area.label === 'The whole site' ? 'Everything: the first version' : area.label}
            </strong>
            <span className={`badge ${area.kind === 'removed' ? 'badge-danger' : area.kind === 'added' ? 'badge-live' : ''}`}>
              {kind[area.kind] || `${area.count} ${area.count === 1 ? 'change' : 'changes'}`}
            </span>
          </div>
          {area.kind === 'changed' && area.sample.length > 0 && (
            <ul className="change-lines">
              {area.sample.map((line) => (
                <li key={line.path} className="change-line">
                  <span className="mono faint">{line.path}</span>
                  <span className="change-before">{line.before ?? '(nothing)'}</span>
                  <span className="change-after">{line.after ?? '(nothing)'}</span>
                </li>
              ))}
              {area.count > area.sample.length && (
                <li className="faint" style={{ fontSize: '0.8125rem' }}>
                  and {area.count - area.sample.length} more, counting every language
                </li>
              )}
            </ul>
          )}
        </li>
      ))}
    </ul>
  )
}

/** Ctrl/⌘-S saves the form on screen, as it would in any editor. No animation: it's a key. */
export function useSaveShortcut(save: () => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        save()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [save, enabled])
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="grid gap-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }, (_, index) => (
        <div key={index} className="skeleton" style={{ height: index === 0 ? 56 : 120 }} />
      ))}
    </div>
  )
}

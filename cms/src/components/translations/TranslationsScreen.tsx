'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Locale } from '@norav/content-schema'
import { apiFetch, send } from '@/lib/api-client'
import type { TranslationItem, TranslationMatrix } from '@/lib/translation-matrix'
import type { CellState } from '@/lib/translation-state'
import { useAdmin, type RevealTarget } from '../shell/admin-context'
import { Notice } from '../ui/feedback'
import { ChevronRightIcon } from '../ui/icons'
import { ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import { ChangeList, StateBadge, stateLabel } from './ReviewBar'
import { setSideBySide } from './side-by-side'

type Filter = 'work' | 'all'

interface Group {
  name: string
  items: TranslationItem[]
}

const needsWork = (item: TranslationItem) => Object.values(item.cells).some((cell) => cell && cell.state !== 'ready')

/** The items in the order the server gave them, under their headings. */
export function groupItems(items: TranslationItem[]): Group[] {
  const groups: Group[] = []
  for (const item of items) {
    const last = groups[groups.length - 1]
    if (last?.name === item.group) last.items.push(item)
    else groups.push({ name: item.group, items: [item] })
  }
  return groups
}

/** How many cells are in each state, across every language. */
export function stateCounts(items: TranslationItem[]): Record<CellState, number> {
  const counts: Record<CellState, number> = { missing: 0, stale: 0, ready: 0 }
  for (const item of items) {
    for (const cell of Object.values(item.cells)) if (cell) counts[cell.state] += 1
  }
  return counts
}

/**
 * Every translation, and what each needs: what is missing, what English has
 * moved past, and what is ready. A cell opens its section, row, post, listing
 * or the profile in that language, beside the English.
 */
export function TranslationsScreen() {
  const { sourceLocale, plan, reveal } = useAdmin()
  const [matrix, setMatrix] = useState<TranslationMatrix | null>(null)
  const [failed, setFailed] = useState(false)
  const [filter, setFilter] = useState<Filter>('work')

  // Each load is numbered: an older one that answers late is not shown over a newer one.
  const loads = useRef(0)
  const load = useCallback(async () => {
    const number = ++loads.current
    const { response, body } = await send(() => apiFetch('/api/admin/translations'))
    if (number !== loads.current) return
    const data = response?.ok ? (body?.data as TranslationMatrix | undefined) : undefined
    setFailed(!data)
    if (data) setMatrix(data)
  }, [])

  // Read again whenever the plan is: a save elsewhere, a publish, coming back to the tab.
  useEffect(() => {
    void load()
  }, [load, plan])

  function open(item: TranslationItem, locale: Locale) {
    setSideBySide(true)
    reveal({ ...item.open, locale } as RevealTarget)
  }

  const items = matrix?.items ?? []
  const counts = stateCounts(items)
  const shown = filter === 'work' ? items.filter(needsWork) : items
  const groups = groupItems(shown)
  const locales = matrix?.locales ?? []
  const source = sourceLocale.toUpperCase()

  return (
    <>
      <ScreenBar crumbs={['Admin', 'Translations']} />
      <div className="screen grid gap-6" style={{ maxWidth: 1040 }}>
        <ScreenHead
          title="Translations"
          lede={`${source} is the source. Each item shows whether its translation is missing, behind ${source} or ready. Open one to translate it beside the ${source} and mark it reviewed.`}
          meta={
            matrix && (
              <>
                <span className="badge badge-danger">{counts.missing} missing</span>
                <span className="badge badge-warn">{counts.stale} behind {source}</span>
                <span className="badge badge-live">{counts.ready} ready</span>
              </>
            )
          }
        />

        {failed && (
          <Notice kind="err">
            The translations did not load.{' '}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
              Try again
            </button>
          </Notice>
        )}

        {!matrix ? (
          !failed && <Skeleton lines={3} />
        ) : (
          <>
            <div className="tr-filters">
              <div className="segmented" role="group" aria-label="Show">
                <button type="button" aria-pressed={filter === 'work'} onClick={() => setFilter('work')}>
                  Needs work
                </button>
                <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                  All
                </button>
              </div>
              <span className="label-mono faint" aria-live="polite">
                {shown.length} of {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            <div className="tr-matrix-wrap">
              <table className="tr-matrix" aria-label="Translations by item and language">
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    {locales.map((locale) => (
                      <th key={locale} scope="col" className="tr-locale">
                        {locale.toUpperCase()}
                      </th>
                    ))}
                  </tr>
                </thead>
                {groups.length === 0 ? (
                  <tbody>
                    <tr>
                      <td colSpan={locales.length + 1} className="tr-none">
                        {filter === 'work' ? 'Every translation is ready.' : 'Nothing has words to translate yet.'}
                      </td>
                    </tr>
                  </tbody>
                ) : (
                  groups.map((group, index) => (
                    <tbody key={`${index}:${group.name}`}>
                      <tr className="tr-group">
                        <th scope="rowgroup" colSpan={locales.length + 1}>
                          {group.name}
                          <span className="tr-group-count">{group.items.length}</span>
                        </th>
                      </tr>
                      {group.items.map((item) => (
                        <ItemRow
                          key={`${item.unit.type}:${item.unit.id}`}
                          item={item}
                          group={group.name}
                          locales={locales}
                          sourceLocale={sourceLocale}
                          onOpen={(locale) => open(item, locale)}
                        />
                      ))}
                    </tbody>
                  ))
                )}
              </table>
            </div>
          </>
        )}
      </div>
    </>
  )
}

function ItemRow({
  item,
  group,
  locales,
  sourceLocale,
  onOpen,
}: {
  item: TranslationItem
  /** Named in each cell's label: two pages each have a "Search listing" and often a "Call to action". */
  group: string
  locales: Locale[]
  sourceLocale: Locale
  onOpen: (locale: Locale) => void
}) {
  return (
    <tr className="tr-item">
      <th scope="row">
        <div className="tr-item-name">
          <span className="tr-item-label">{item.label}</span>
          {item.offSite && <span className="label-mono faint">Not on the site</span>}
        </div>
      </th>
      {locales.map((locale) => {
        const cell = item.cells[locale]
        return (
          <td key={locale}>
            {cell && (
              <button
                type="button"
                className="tr-cell"
                onClick={() => onOpen(locale)}
                aria-label={`${group}, ${item.label}, ${locale.toUpperCase()}: ${stateLabel(cell, sourceLocale).text}. Open it beside ${sourceLocale.toUpperCase()}`}
              >
                <StateBadge cell={cell} sourceLocale={sourceLocale} />
                <ChevronRightIcon size={14} className="tr-open" />
              </button>
            )}
            {/* Beside its cell, not in the row's header, which names the row for every cell. */}
            {cell?.state === 'stale' && cell.changes.length > 0 && <ChangeList cell={cell} sourceLocale={sourceLocale} />}
          </td>
        )
      })}
    </tr>
  )
}

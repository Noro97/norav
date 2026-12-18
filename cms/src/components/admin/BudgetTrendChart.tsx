'use client'

import { useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import type { BudgetPoint, BudgetTrend } from '@/lib/budget-trend'
import { shortDate } from '@/lib/format'
import { pagePath } from '@/lib/pages'

const percent = (share: number) => `${Math.round(share * 100)}%`

type SeriesName = 'shell' | 'page'

const SERIES: readonly { name: SeriesName; label: string }[] = [
  { name: 'shell', label: 'Shared content' },
  { name: 'page', label: 'Fullest page' },
]

const shareOf = (point: BudgetPoint, name: SeriesName) => point[name]?.share ?? null

/** The site's limit, and a little air above it, or above whatever went over. */
const HEADROOM = 1.08

/**
 * How full the site's content was at each of the last publications, as a share
 * of the limit a publish stops at. Drawn in percentages of the box, so it
 * needs no measuring, and read in full from the table under it.
 */
export function BudgetTrendChart({ trend }: { trend: BudgetTrend }) {
  const [pointedAt, setActive] = useState<number | null>(null)
  const { points, warnAt } = trend
  // A refetch can bring fewer versions than the pointer was over.
  const active = pointedAt !== null && pointedAt < points.length ? pointedAt : null
  const last = points[points.length - 1]
  if (!last) return <p className="m-0 muted">The trend starts with the first publish.</p>

  const top = Math.max(1, ...points.flatMap((point) => [point.shell.share, point.page?.share ?? 0])) * HEADROOM
  const x = (index: number) => (points.length === 1 ? 50 : (index / (points.length - 1)) * 100)
  const y = (share: number) => (1 - share / top) * 100
  const fullest = Math.max(last.shell.share, last.page?.share ?? 0)
  const pointed = active === null ? undefined : points[active]

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const along = (event.clientX - box.left) / box.width
    setActive(Math.max(0, Math.min(points.length - 1, Math.round(along * (points.length - 1)))))
  }

  return (
    <div className="grid gap-4">
      <p className="m-0 muted">
        {fullest > 1
          ? 'The live content is over the limit: the next publish needs it shorter.'
          : fullest >= warnAt
            ? `Close to the limit: past 100% a publish stops.`
            : `Room to spare. Past 100% a publish stops.`}
      </p>
      <ul className="trend-legend">
        {SERIES.map(({ name, label }) => {
          const share = shareOf(last, name)
          return (
            share !== null && (
              <li key={name} data-series={name}>
                <span className="trend-key" aria-hidden="true" />
                {label} <strong>{percent(share)}</strong>
                {name === 'page' && last.page?.slug && <span className="faint">{pagePath(last.page.slug)}</span>}
              </li>
            )
          )
        })}
      </ul>

      <div className="trend" aria-hidden="true">
        <div className="trend-axis">
          {[1, 0.5, 0].map((tick) => (
            <span key={tick} style={{ top: `${y(tick)}%` }}>
              {percent(tick)}
            </span>
          ))}
        </div>
        <div className="trend-plot" onPointerMove={onPointerMove} onPointerDown={onPointerMove} onPointerLeave={() => setActive(null)}>
          {[0, 0.5].map((tick) => (
            <span key={tick} className="trend-grid" style={{ top: `${y(tick)}%` }} />
          ))}
          <span className="trend-grid trend-limit" style={{ top: `${y(1)}%` }} />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            {SERIES.map(({ name }) => (
              <polyline
                key={name}
                data-series={name}
                points={points
                  .flatMap((point, index) => {
                    const share = shareOf(point, name)
                    return share === null ? [] : [`${x(index)},${y(share)}`]
                  })
                  .join(' ')}
              />
            ))}
          </svg>
          {active !== null && pointed && <span className="trend-cross" style={{ left: `${x(active)}%` }} />}
          {SERIES.map(({ name }) => {
            const index = active ?? points.length - 1
            const share = shareOf(points[index]!, name)
            return (
              share !== null && (
                <span key={name} className="trend-dot" data-series={name} style={{ left: `${x(index)}%`, top: `${y(share)}%` }} />
              )
            )
          })}
          {active !== null && pointed && (
            <div className="trend-tip" style={{ '--at': x(active) / 100 } as CSSProperties}>
              <span className="faint">
                v{pointed.version} · {shortDate(pointed.publishedAt)}
              </span>
              {SERIES.map(({ name, label }) => {
                const share = shareOf(pointed, name)
                return (
                  share !== null && (
                    <span key={name} data-series={name} className="trend-tip-row">
                      <span className="trend-key" />
                      <strong>{percent(share)}</strong> {name === 'page' && pointed.page?.slug ? pagePath(pointed.page.slug) : label}
                    </span>
                  )
                )
              })}
            </div>
          )}
        </div>
        <div className="trend-ends">
          <span>v{points[0]!.version}</span>
          {points.length > 1 && <span>v{last.version}</span>}
        </div>
      </div>

      <details className="trend-table">
        <summary>Show the numbers</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Version</th>
              <th scope="col">Shared content</th>
              <th scope="col">Fullest page</th>
            </tr>
          </thead>
          <tbody>
            {[...points].reverse().map((point) => (
              <tr key={point.version}>
                <th scope="row">
                  v{point.version} <span className="faint">{shortDate(point.publishedAt)}</span>
                </th>
                <td>
                  {percent(point.shell.share)} <span className="faint">{point.shell.locale}</span>
                </td>
                <td>
                  {point.page ? (
                    <>
                      {percent(point.page.share)}{' '}
                      <span className="faint">
                        {pagePath(point.page.slug ?? '')} {point.page.locale}
                      </span>
                    </>
                  ) : (
                    'None'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}

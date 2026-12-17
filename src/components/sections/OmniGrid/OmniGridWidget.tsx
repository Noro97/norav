import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  type SortingState,
} from '@tanstack/react-table'
import { useReveal } from '@/hooks/useReveal'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useBlock } from '@/content/ContentProvider'
import { GalleryVariant } from '@/components/ui/effects/GalleryVariant'
import type { CaseStudyContent, CaseStudySettings } from '@norav/content-schema'
import { useShipments } from './useShipments'
import { OMNIGRID_COLUMNS, STATUS_COLORS, PRIORITY_COLORS } from './omnigrid.data'
import type { ShipmentRecord, ShipmentStatus, ShipmentPriority } from './omnigrid.data'
import { ShipmentDetailModal } from './ShipmentDetailModal'
import { AnimatePresence } from 'framer-motion'
import { originOf } from '@/lib/motion'
import type { ModalOrigin } from '@/components/ui/ModalShell'
import type { DemoProps } from '../demo/DemoFrame'
import { Arrive } from '../demo/Arrive'
import {
  CACHE_FLOW_VIEWBOX,
  TABLE_BODY,
  TABLE_CARD,
  TABLE_FILTER,
  TABLE_FILTER_BAR,
  TABLE_HEAD_CELL,
  TABLE_HEIGHT,
  TABLE_SIDEBAR,
  TABLE_STATS,
} from '../blueprints/layout'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, gcTime: 5 * 60_000 } },
})

const CACHE_COLORS: Record<string, string> = {
  FRESH: 'bg-status-success/20 text-status-success border-status-success/30',
  STALE: 'bg-status-warning/20 text-status-warning border-status-warning/30',
  FETCHING: 'bg-secondary-500/20 text-secondary-400 border-secondary-500/30',
}

// A new `[]` each render gives the table new rows each render, and the
// render-time effect below then sets state again until the data arrives.
const NO_SHIPMENTS: ShipmentRecord[] = []

function OmniGridContent({ onArrive }: DemoProps) {
  const block = useBlock<CaseStudyContent, CaseStudySettings>('omnigrid')
  const { t } = useTranslation(['projects', 'common'])
  const sectionRef = useRef<HTMLDivElement>(null)
  const still = useReducedMotion()

  const [sorting, setSorting] = useState<SortingState>([])
  const [globalFilter, setGlobalFilter] = useState('')
  const [selectedRow, setSelectedRow] = useState<ShipmentRecord | null>(null)
  // Where the row was clicked — the modal grows out of that point.
  const [modalOrigin, setModalOrigin] = useState<ModalOrigin | null>(null)
  const [showLightning, setShowLightning] = useState(false)

  const { data: shipments = NO_SHIPMENTS, cacheStatus, dataUpdatedAt } = useShipments()

  useReveal(sectionRef, '.omnigrid-sidebar, .omnigrid-main')

  // The compiler cannot memoise TanStack Table's returned functions and says so; it skips this component, which is fine.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: shipments,
    columns: OMNIGRID_COLUMNS,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  const { rows } = table.getRowModel()

  const lightningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (lightningTimerRef.current) clearTimeout(lightningTimerRef.current)
  }, [])

  const handleRowClick = useCallback((record: ShipmentRecord, origin: ModalOrigin) => {
    setModalOrigin(origin)
    setSelectedRow(record)
    setShowLightning(true)
    if (lightningTimerRef.current) clearTimeout(lightningTimerRef.current)
    lightningTimerRef.current = setTimeout(() => setShowLightning(false), 600)
  }, [])

  // Measure actual render → commit duration for the rows currently displayed
  const renderStartRef = useRef(performance.now())
  renderStartRef.current = performance.now()
  const [renderTime, setRenderTime] = useState(0)
  useLayoutEffect(() => {
    setRenderTime(Math.round((performance.now() - renderStartRef.current) * 100) / 100)
  }, [rows])

  if (!block) return null
  const { content, settings } = block
  const screenshots = content.screenshots.map((s) => s.image).filter(Boolean)

  return (
    <Arrive onArrive={onArrive} className="relative">
      {/* Main content: sidebar + table */}
      <div ref={sectionRef} className={TABLE_BODY}>
        {/* Sidebar */}
        <div className={`${TABLE_SIDEBAR} omnigrid-sidebar`}>
          {/* Cache Status */}
          <div className={TABLE_CARD}>
            <p className="type-label text-tertiary-ink/55 mb-4">
              {t('projects:omnigrid.cache.status')}
            </p>
            <div className="flex items-center gap-3 mb-4">
              <span className={`case-study-pill text-caption font-mono transition-colors duration-quick ${CACHE_COLORS[cacheStatus]}`}>
                {t(`projects:omnigrid.cache.${cacheStatus.toLowerCase()}`)}
              </span>
              {showLightning && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-secondary-400" aria-hidden="true">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
              )}
            </div>
            <div className="space-y-2 text-caption font-mono text-tertiary-ink/55">
              <div className="flex justify-between">
                <span>{t('projects:omnigrid.cache.lastFetch')}</span>
                <span className="text-tertiary-ink/50">
                  {dataUpdatedAt ? `${Math.round((Date.now() - dataUpdatedAt) / 1000)}s ago` : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Cache-Hit visualization */}
          <div className={TABLE_CARD}>
            <p className="type-label text-tertiary-ink/55 mb-3">
              Cache-Hit Flow
            </p>
            <svg viewBox={CACHE_FLOW_VIEWBOX} className="w-full" aria-hidden="true">
              {/* Request node */}
              <circle cx="30" cy="40" r="18" fill="color-mix(in srgb, var(--color-secondary-500) 15%, transparent)" stroke="color-mix(in srgb, var(--color-secondary-500) 40%, transparent)" strokeWidth="1.5" />
              <text x="30" y="44" textAnchor="middle" fill="color-mix(in srgb, var(--color-secondary-500) 80%, transparent)" fontSize="7" fontFamily="var(--font-mono)">REQ</text>

              {/* Arrow to cache */}
              <line x1="50" y1="40" x2="90" y2="40" stroke="color-mix(in srgb, var(--color-secondary-500) 40%, transparent)" strokeWidth="1" strokeDasharray="4 2">
                {!still && <animate attributeName="stroke-dashoffset" from="0" to="-12" dur="1.5s" repeatCount="indefinite" />}
              </line>

              {/* Cache node */}
              <circle cx="120" cy="40" r="22" fill="color-mix(in srgb, var(--color-status-success) 15%, transparent)" stroke="color-mix(in srgb, var(--color-status-success) 50%, transparent)" strokeWidth="1.5" />
              <text x="120" y="37" textAnchor="middle" fill="color-mix(in srgb, var(--color-status-success) 90%, transparent)" fontSize="7" fontFamily="var(--font-mono)">CACHE</text>
              <text x="120" y="47" textAnchor="middle" fill="color-mix(in srgb, var(--color-status-success) 50%, transparent)" fontSize="6" fontFamily="var(--font-mono)">HIT</text>

              {/* Lightning bolt */}
              <polygon points="155 28 148 42 155 42 152 56 162 38 155 38 158 28" fill="color-mix(in srgb, var(--color-secondary-500) 60%, transparent)" />

              {/* Response node */}
              <circle cx="200" cy="40" r="18" fill="color-mix(in srgb, var(--color-secondary-500) 10%, transparent)" stroke="color-mix(in srgb, var(--color-secondary-500) 30%, transparent)" strokeWidth="1" />
              <text x="200" y="43" textAnchor="middle" fill="color-mix(in srgb, var(--color-secondary-500) 50%, transparent)" fontSize="6" fontFamily="var(--font-mono)">DATA</text>

              {/* Arrow cache to response */}
              <line x1="168" y1="40" x2="180" y2="40" stroke="color-mix(in srgb, var(--color-secondary-500) 30%, transparent)" strokeWidth="1" strokeDasharray="4 2">
                {!still && <animate attributeName="stroke-dashoffset" from="0" to="-12" dur="1s" repeatCount="indefinite" />}
              </line>
            </svg>
          </div>

          {/* Engineering Log */}
          <div className={TABLE_CARD}>
            <p className="type-label text-tertiary-ink/55 mb-3">
              {t('projects:omnigrid.engineering.title')}
            </p>

            <div className="mb-4">
              <p className="text-caption font-semibold text-tertiary-ink mb-1.5">
                {t('projects:omnigrid.engineering.headlessVsComponent')}
              </p>
              <p className="text-caption text-tertiary-ink/55 leading-relaxed">
                {t('projects:omnigrid.engineering.headlessDesc')}
              </p>
            </div>

            <div className="h-px bg-tertiary-ink/[0.06] my-3" />

            <div>
              <p className="text-caption font-semibold text-tertiary-ink mb-1.5">
                {t('projects:omnigrid.engineering.serverVsClient')}
              </p>
              <p className="text-caption text-tertiary-ink/55 leading-relaxed">
                {t('projects:omnigrid.engineering.serverDesc')}
              </p>
            </div>
          </div>

        </div>

        {/* Main table area */}
        <div className="omnigrid-main flex-1 min-w-0">
          {/* Filter bar */}
          <div className={TABLE_FILTER_BAR}>
            <div className="relative flex-1 max-w-sm">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="absolute left-3 top-1/2 -translate-y-1/2 text-tertiary-ink/55">
                <circle cx="11" cy="11" r="8" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
              <input
                type="text"
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder={t('projects:omnigrid.filterPlaceholder')}
                aria-label={t('projects:omnigrid.filterPlaceholder')}
                className={`${TABLE_FILTER} text-tertiary-ink/70 bg-tertiary-ink/[0.03] border-tertiary-ink/[0.08] placeholder:text-tertiary-ink/55 focus:border-primary-500/50 transition-colors`}
              />
            </div>

            {/* Stats bar */}
            <div className={`${TABLE_STATS} text-tertiary-ink/55`}>
              <span>{rows.length.toLocaleString()} rows</span>
              <span aria-hidden="true" className="text-tertiary-ink/55">|</span>
              <span>{sorting.length} sorted</span>
              <span aria-hidden="true" className="text-tertiary-ink/55">|</span>
              <span>{renderTime < 1 ? '<1' : renderTime}ms render</span>
              <span aria-hidden="true" className="text-tertiary-ink/55">|</span>
              <span className={`case-study-pill py-0.5 text-caption ${CACHE_COLORS[cacheStatus]}`}>
                {cacheStatus}
              </span>
            </div>
          </div>

          {/* A table by its roles: a header's button sorts, and a shipment's ID is a button that opens it, so a keyboard can do both. */}
          <div
            role="table"
            aria-label={content.title}
            className={`case-study-card ${shipments.length ? 'max-h-[600px]' : TABLE_HEIGHT} overflow-y-auto overflow-x-auto scrollbar-hidden`}
            // A focused row scrolls in below the sticky header row, not under it.
            style={{ scrollPaddingTop: '2.75rem' }}
          >
            <div role="row" className="flex items-center border-b border-tertiary-ink/[0.06] sticky top-0 z-10 bg-tertiary-card min-w-[1060px]">
              {table.getHeaderGroups()[0]?.headers.map((header) => {
                const sorted = header.column.getIsSorted()
                return (
                  <div
                    key={header.id}
                    role="columnheader"
                    aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}
                    style={{ width: header.getSize(), flexShrink: 0 }}
                    className={`${TABLE_HEAD_CELL} text-tertiary-ink/55 hover:text-tertiary-ink transition-colors select-none`}
                  >
                    <button type="button" onClick={header.column.getToggleSortingHandler()} className="flex items-center gap-1 cursor-pointer">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {sorted === 'asc' && <span aria-hidden="true" className="text-tertiary-ink">↑</span>}
                      {sorted === 'desc' && <span aria-hidden="true" className="text-tertiary-ink">↓</span>}
                    </button>
                  </div>
                )
              })}
            </div>

            <div role="rowgroup">
              {rows.map((row) => (
                <div
                  key={row.id}
                  role="row"
                  onClick={(e) => handleRowClick(row.original, originOf(e))}
                  className="flex items-center border-b border-tertiary-ink/[0.03] hover:bg-tertiary-ink/[0.03] transition-colors cursor-pointer min-w-[1060px]"
                >
                  {row.getVisibleCells().map((cell, index) => {
                    const isStatus = cell.column.id === 'status'
                    const isPriority = cell.column.id === 'priority'
                    let cellClass = 'text-tertiary-ink/50'
                    if (isStatus) cellClass = STATUS_COLORS[cell.getValue() as ShipmentStatus] ?? cellClass
                    if (isPriority) cellClass = PRIORITY_COLORS[cell.getValue() as ShipmentPriority] ?? cellClass

                    return (
                      <div
                        key={cell.id}
                        role="cell"
                        style={{ width: cell.column.getSize(), flexShrink: 0 }}
                        className={`px-3 py-2.5 text-caption font-mono truncate ${cellClass}`}
                      >
                        {index === 0 ? (
                          // No handler of its own: its click reaches the row's, which opens the shipment for a mouse too.
                          <button type="button" className="w-full text-left truncate cursor-pointer">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </button>
                        ) : (
                          flexRender(cell.column.columnDef.cell, cell.getContext())
                        )}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {screenshots.length > 0 && (
        <div className="mt-10">
          <GalleryVariant images={screenshots} variant={settings.galleryStyle} alt={content.title} />
        </div>
      )}

      <AnimatePresence>
        {selectedRow && (
          <ShipmentDetailModal
            shipment={selectedRow}
            origin={modalOrigin}
            onClose={() => setSelectedRow(null)}
          />
        )}
      </AnimatePresence>
    </Arrive>
  )
}

/** The demo's body. Its words are the frame's (demo/DemoFrame.tsx), and its blueprint is blueprints/omnigrid.tsx. */
export function OmniGridWidget({ onArrive }: DemoProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <OmniGridContent onArrive={onArrive} />
    </QueryClientProvider>
  )
}

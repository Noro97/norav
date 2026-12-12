import { useTranslation } from 'react-i18next'
import { demoBlock, demoCode } from '../demo/DemoFrame'
import { OUTLINE, Words } from './kit'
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
} from './layout'

/** The request, the cache and the data it hands back. */
const FLOW_NODES = [
  { x: 30, r: 18 },
  { x: 120, r: 22 },
  { x: 200, r: 18 },
]

/** As many rows as the table shows before it scrolls. */
const ROWS = 15

/** OmniGrid while its rows are on their way: the cache panel, the notes, and the table at its full height. */
export function OmniGridBlueprint() {
  const { t } = useTranslation(['projects', 'common'])
  const notes = [
    { title: t('projects:omnigrid.engineering.headlessVsComponent'), body: t('projects:omnigrid.engineering.headlessDesc') },
    { title: t('projects:omnigrid.engineering.serverVsClient'), body: t('projects:omnigrid.engineering.serverDesc') },
  ]

  return (
    <div className="relative">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-secondary-500/[0.03] blur-[120px] pointer-events-none" />

      <div className={TABLE_BODY}>
        <div className={TABLE_SIDEBAR}>
          <div className={TABLE_CARD}>
            <Words className="type-label block mb-4">{t('projects:omnigrid.cache.status')}</Words>
            <div className="flex items-center gap-3 mb-4">
              <span className={`case-study-pill text-caption font-mono ${OUTLINE}`}>
                <Words>{t('projects:omnigrid.cache.fetching')}</Words>
              </span>
            </div>
            <div className="space-y-2 text-caption font-mono">
              <div className="flex justify-between">
                <Words>{t('projects:omnigrid.cache.lastFetch')}</Words>
                <Words>—</Words>
              </div>
            </div>
          </div>

          <div className={TABLE_CARD}>
            <Words className="type-label block mb-3">Cache-Hit Flow</Words>
            <svg viewBox={CACHE_FLOW_VIEWBOX} className="w-full text-tertiary-ink/15">
              {FLOW_NODES.map((node) => (
                <circle key={node.x} cx={node.x} cy="40" r={node.r} fill="none" stroke="currentColor" strokeDasharray="4 3" />
              ))}
            </svg>
          </div>

          <div className={TABLE_CARD}>
            <Words className="type-label block mb-3">{t('projects:omnigrid.engineering.title')}</Words>
            {notes.map((note, i) => (
              <div key={note.title}>
                {i > 0 && <div className="h-px bg-tertiary-ink/[0.06] my-3" />}
                <div className={i === 0 ? 'mb-4' : undefined}>
                  <Words className="block text-caption font-semibold mb-1.5">{note.title}</Words>
                  <Words className="block text-caption leading-relaxed">{note.body}</Words>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className={TABLE_FILTER_BAR}>
            <div className="relative flex-1 max-w-sm">
              {/* Inline-block and on one line, as the demo's field is. */}
              <span className={`inline-block whitespace-nowrap ${TABLE_FILTER} ${OUTLINE}`}>
                <Words>{t('projects:omnigrid.filterPlaceholder')}</Words>
              </span>
            </div>
            <div className={TABLE_STATS}>
              <Words>100 rows</Words>
              <Words>|</Words>
              <Words>0 sorted</Words>
              <Words>|</Words>
              <Words>{'<1ms render'}</Words>
              <Words>|</Words>
              <span className={`case-study-pill py-0.5 text-caption ${OUTLINE}`}>
                <Words>FRESH</Words>
              </span>
            </div>
          </div>

          <div className={`case-study-card ${TABLE_HEIGHT} overflow-hidden`}>
            <div className="border-b border-tertiary-ink/[0.06]">
              <Words className={`block ${TABLE_HEAD_CELL}`}>ID</Words>
            </div>
            {Array.from({ length: ROWS }, (_, i) => (
              <div key={i} className="h-[37px] border-b border-dashed border-tertiary-ink/[0.06]" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export const OmniGridDemo = demoBlock('omnigrid', demoCode(() => import('../OmniGrid/OmniGridWidget'), 'OmniGridWidget', true), OmniGridBlueprint)

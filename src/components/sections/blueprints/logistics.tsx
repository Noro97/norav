import { useTranslation } from 'react-i18next'
import { demoBlock, demoCode } from '../demo/DemoFrame'
import { ACTION, Dot, OUTLINE, Words } from './kit'
import { HUBS, LOGISTICS_ACTION, LOGISTICS_CONTROLS, LOGISTICS_LOG, LOGISTICS_METRIC, MAP_BOX, MAP_LABEL } from './layout'

/** A few lines of latitude and longitude, where the map will be. */
function Graticule() {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="none" className="absolute inset-0 w-full h-full text-tertiary-ink/10">
      {[75, 150, 225].map((y) => (
        <line key={`y${y}`} x1="0" y1={y} x2="400" y2={y} stroke="currentColor" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
      ))}
      {[100, 200, 300].map((x) => (
        <line key={`x${x}`} x1={x} y1="0" x2={x} y2="300" stroke="currentColor" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  )
}

/** NexusRoute before its map loads: the map's frame, the empty counts and the stress test. */
export function LogisticsBlueprint() {
  const { t } = useTranslation(['projects', 'common'])
  const metrics = [
    { value: '0', label: t('projects:logistics.metrics.nodes') },
    { value: '0', label: t('projects:logistics.metrics.routes') },
    { value: String(HUBS.length), label: t('projects:logistics.metrics.hubs') },
  ]

  return (
    <div>
      <div className={MAP_BOX}>
        <Graticule />
        <span className={`${MAP_LABEL} ${OUTLINE}`}>
          <Words>{t('projects:logistics.liveLabel', { count: HUBS.length })}</Words>
        </span>
      </div>

      <div className={LOGISTICS_CONTROLS}>
        <div className="grid grid-cols-3 gap-4">
          {metrics.map((metric) => (
            <div key={metric.label} className={LOGISTICS_METRIC}>
              <Words className="block text-heading-small font-black font-mono">{metric.value}</Words>
              <Words className="block text-caption font-mono mt-1">{metric.label}</Words>
            </div>
          ))}
        </div>

        <span className={`${LOGISTICS_ACTION} ${ACTION}`}>
          <Dot className="w-2.5 h-2.5" />
          <Words>{t('projects:logistics.stressTest.run')}</Words>
        </span>

        <div className={LOGISTICS_LOG}>
          <Words className="block">{t('projects:logistics.log.sourceUpdate', { markers: 0, connections: 0 })}</Words>
        </div>
      </div>
    </div>
  )
}

export const LogisticsDemo = demoBlock('logistics', demoCode(() => import('../LogisticsWidget'), 'LogisticsWidget'), LogisticsBlueprint, true)

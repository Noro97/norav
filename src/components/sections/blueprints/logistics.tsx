import { useTranslation } from 'react-i18next'
import { demoBlock, demoCode } from '../demo/DemoFrame'
import { ACTION, Dot, OUTLINE, Words } from './kit'
import { HUBS, LOGISTICS_ACTION, LOGISTICS_CONTROLS, LOGISTICS_LOG, LOGISTICS_METRIC, MAP_BOX, MAP_LABEL } from './layout'

/**
 * The map at rest, as `scripts/map-picture.mjs` draws it from the built site: Yerevan, its
 * tiles and their attribution. On a phone it opens the first screen, and a picture that
 * needs no code paints long before the map's chain of code and tiles. It's drawn at 412 px.
 * At other widths it scales, while the live map keeps zoom 12 and shows more or less of the
 * city: the crossfade covers the difference.
 */
const MAP_PICTURE = '/assets/demos/nexusroute-map-v1.webp'

/** NexusRoute before its map loads: a picture of the map, the empty counts and the stress test. */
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
        <img src={MAP_PICTURE} alt="" width={724} height={542} fetchPriority="high" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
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

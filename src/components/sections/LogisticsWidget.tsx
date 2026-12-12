import { useRef, useState, useEffect, useCallback, lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { useReveal } from '@/hooks/useReveal'
import { useBlock } from '@/content/ContentProvider'
import { GalleryVariant } from '@/components/ui/effects/GalleryVariant'
import type { CaseStudyContent, CaseStudySettings } from '@norav/content-schema'
import type { DemoProps } from './demo/DemoFrame'
import { Arrive } from './demo/Arrive'
import { HUBS, LOGISTICS_ACTION, LOGISTICS_CONTROLS, LOGISTICS_LOG, LOGISTICS_METRIC, MAP_BOX, MAP_LABEL } from './blueprints/layout'

const MapView = lazy(() => import('./MapView'))

function generateMarkers(count: number): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = []
  for (let i = 0; i < count; i++) {
    // Cluster around real hub cities with some scatter
    const hub = HUBS[i % HUBS.length]!
    const scatter = Math.min(count / 50, 15)
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [
          hub[0] + (Math.random() - 0.5) * scatter,
          hub[1] + (Math.random() - 0.5) * scatter,
        ],
      },
      properties: { id: i, intensity: Math.random(), hub: hub[2] },
    })
  }
  return { type: 'FeatureCollection', features }
}

function generateConnections(count: number): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = []
  for (let i = 0; i < count; i++) {
    const from = HUBS[Math.floor(Math.random() * HUBS.length)]!
    const to = HUBS[Math.floor(Math.random() * HUBS.length)]!
    if (from === to) continue
    features.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [from[0], from[1]],
          [to[0], to[1]],
        ],
      },
      properties: { id: i, from: from[2], to: to[2] },
    })
  }
  return { type: 'FeatureCollection', features }
}

/** The demo's body: the map and what drives it. Its words are the frame's (demo/DemoFrame.tsx), and its blueprint is blueprints/logistics.tsx. */
export function LogisticsWidget({ onArrive }: DemoProps) {
  const block = useBlock<CaseStudyContent, CaseStudySettings>('logistics')
  const { t } = useTranslation('projects')
  const sectionRef = useRef<HTMLDivElement>(null)
  const [markerCount, setMarkerCount] = useState(0)
  const [isStressTesting, setIsStressTesting] = useState(false)
  const [mapLoaded, setMapLoaded] = useState(false)
  const [markers, setMarkers] = useState<GeoJSON.FeatureCollection | null>(null)
  const [connections, setConnections] = useState<GeoJSON.FeatureCollection | null>(null)
  const stressRafRef = useRef(0)
  const routeCount = connections?.features.length ?? 0

  useReveal(sectionRef, '.logistics-content, .logistics-map')

  // Cancel stress test rAF on unmount
  useEffect(() => {
    return () => cancelAnimationFrame(stressRafRef.current)
  }, [])

  const handleMapLoaded = useCallback(() => setMapLoaded(true), [])

  const handleStressTest = useCallback(() => {
    cancelAnimationFrame(stressRafRef.current)
    setIsStressTesting(true)
    setMarkerCount(0)

    const total = 40
    let added = 0
    const batchSize = 10

    const addBatch = () => {
      added += batchSize
      const current = Math.min(added, total)
      setMarkerCount(current)
      setMarkers(generateMarkers(current))
      setConnections(generateConnections(Math.floor(current / 8)))
      if (current < total) {
        stressRafRef.current = requestAnimationFrame(addBatch)
      } else {
        setIsStressTesting(false)
      }
    }
    stressRafRef.current = requestAnimationFrame(addBatch)
  }, [])

  if (!block) return null
  const { content, settings } = block
  const screenshots = content.screenshots.map((s) => s.image).filter(Boolean)

  return (
    <Arrive onArrive={onArrive} ready={mapLoaded}>
      <div ref={sectionRef}>
        <div className={`${MAP_BOX} logistics-map`}>
          <Suspense
            fallback={
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
              </div>
            }
          >
            <MapView
              markers={markers}
              connections={connections}
              onLoad={handleMapLoaded}
            />
          </Suspense>
          {/* Overlay label */}
          <div className={`${MAP_LABEL} text-tertiary-ink/55 bg-tertiary-shade/50`}>
            {t('logistics.liveLabel', { count: HUBS.length })}
          </div>
        </div>

        <div className={`${LOGISTICS_CONTROLS} logistics-content`}>
          {/* Counted from what the map is drawing */}
          <div className="grid grid-cols-3 gap-4">
            <div className={LOGISTICS_METRIC}>
              <div className="text-heading-small font-black text-secondary-300 font-mono">{markerCount}</div>
              <div className="text-caption text-tertiary-ink/60 font-mono mt-1">{t('logistics.metrics.nodes')}</div>
            </div>
            <div className={LOGISTICS_METRIC}>
              <div className="text-heading-small font-black text-primary-400 font-mono">{routeCount}</div>
              <div className="text-caption text-tertiary-ink/60 font-mono mt-1">{t('logistics.metrics.routes')}</div>
            </div>
            <div className={LOGISTICS_METRIC}>
              <div className="text-heading-small font-black text-primary-400 font-mono">{HUBS.length}</div>
              <div className="text-caption text-tertiary-ink/60 font-mono mt-1">{t('logistics.metrics.hubs')}</div>
            </div>
          </div>

          {/* Stress Test Button */}
          <button
            onClick={handleStressTest}
            disabled={isStressTesting}
            className={`${LOGISTICS_ACTION} bg-primary-500/10 border border-primary-500/30 text-primary-400 transition-[color,background-color,border-color,opacity] duration-quick hover:bg-primary-500/20 hover:border-primary-500/50 disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${isStressTesting ? 'bg-status-warning animate-pulse' : 'bg-primary-500'}`} />
            {isStressTesting ? t('logistics.stressTest.rendering', { count: markerCount }) : t('logistics.stressTest.run')}
          </button>

          {/* Live log, holding its line until the map has loaded so nothing moves when it does */}
          <div className={`${LOGISTICS_LOG} text-tertiary-ink/55`}>
            <div>{t('logistics.log.sourceUpdate', { markers: markerCount, connections: routeCount })}</div>
          </div>
        </div>
      </div>

      {screenshots.length > 0 && (
        <div className="mt-6">
          <GalleryVariant images={screenshots} variant={settings.galleryStyle} alt={content.title} />
        </div>
      )}
    </Arrive>
  )
}

import { useContent } from '@/content/ContentProvider'
import type { MotionModule } from '@/motion/types'
import { Diagram } from './kit/Diagram'
import { diagramFor } from './registry'

/** Every diagram's motion, a `diagrams-motion-*.js` chunk with the diagrams budget (`scripts/chunk-graph.mjs`). */
const loadMotion = (): Promise<MotionModule> => import('./kit/motion')

interface SystemDiagramProps {
  /** A diagram the kit draws, as a block names it. */
  id?: string
  caption?: string
  className?: string
}

/** The diagram a block names, in the page's language. Nothing for an id the kit doesn't draw. */
export function SystemDiagram({ id, caption, className }: SystemDiagramProps) {
  const { locale } = useContent()
  const found = diagramFor(id)
  if (!found) return null
  return <Diagram spec={found.spec} labels={found.labels[locale]} caption={caption} load={loadMotion} className={className} />
}

import type { DiagramId, Locale } from '@norav/content-schema'
import type { DiagramLabels, DiagramSpec } from './kit/types'
import { PUBLISH_PIPELINE_LABELS } from './publish-pipeline/labels'
import { PUBLISH_PIPELINE } from './publish-pipeline/spec'

export interface RegisteredDiagram {
  spec: DiagramSpec
  labels: Record<Locale, DiagramLabels>
}

/** Every diagram a block can name (`DIAGRAM_IDS` in the schema), with its words in each language. */
export const DIAGRAMS: Record<DiagramId, RegisteredDiagram> = {
  'publish-pipeline': { spec: PUBLISH_PIPELINE, labels: PUBLISH_PIPELINE_LABELS },
}

/** The diagram an id names, or nothing for an id the kit doesn't draw: content can be newer than the code. */
export function diagramFor(id: string | undefined): RegisteredDiagram | undefined {
  return id !== undefined && Object.prototype.hasOwnProperty.call(DIAGRAMS, id) ? DIAGRAMS[id as DiagramId] : undefined
}

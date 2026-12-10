import type { DiagramId, Locale } from '@norav/content-schema'
import { API_CONTRACT_LABELS } from './api-contract/labels'
import { JUDGING_QUEUE_LABELS } from './judging-queue/labels'
import type { DiagramLabels, DiagramSpec } from './kit/types'
import { PUBLISH_PIPELINE_LABELS } from './publish-pipeline/labels'
import { SPECS } from './specs'

export interface RegisteredDiagram {
  spec: DiagramSpec
  labels: Record<Locale, DiagramLabels>
}

/** Every diagram a block can name (`DIAGRAM_IDS` in the schema), with its words in each language. */
export const DIAGRAMS: Record<DiagramId, RegisteredDiagram> = {
  'publish-pipeline': { spec: SPECS['publish-pipeline'], labels: PUBLISH_PIPELINE_LABELS },
  'judging-queue': { spec: SPECS['judging-queue'], labels: JUDGING_QUEUE_LABELS },
  'api-contract': { spec: SPECS['api-contract'], labels: API_CONTRACT_LABELS },
}

/** The diagram an id names, or nothing for an id the kit doesn't draw: content can be newer than the code. */
export function diagramFor(id: string | undefined): RegisteredDiagram | undefined {
  return id !== undefined && Object.prototype.hasOwnProperty.call(DIAGRAMS, id) ? DIAGRAMS[id as DiagramId] : undefined
}

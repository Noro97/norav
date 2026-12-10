import type { DiagramId } from '@norav/content-schema'
import { API_CONTRACT } from './api-contract/spec'
import { JUDGING_QUEUE } from './judging-queue/spec'
import type { DiagramSpec } from './kit/types'
import { PUBLISH_PIPELINE } from './publish-pipeline/spec'

/**
 * Every diagram's shape, without its words: what a drawing with no labels
 * needs, such as a work row's schematic, so it doesn't carry both languages.
 */
export const SPECS: Record<DiagramId, DiagramSpec> = {
  'publish-pipeline': PUBLISH_PIPELINE,
  'judging-queue': JUDGING_QUEUE,
  'api-contract': API_CONTRACT,
}

/** The spec an id names, or nothing for an id the kit doesn't draw: content can be newer than the code. */
export function specFor(id: string | undefined): DiagramSpec | undefined {
  return id !== undefined && Object.prototype.hasOwnProperty.call(SPECS, id) ? SPECS[id as DiagramId] : undefined
}

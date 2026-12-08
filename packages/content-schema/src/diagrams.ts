/**
 * The diagrams the site's kit draws (`src/diagrams/`), by id. A block names one
 * of these, so the editor can't pick a drawing that doesn't exist, and the
 * site's registry is tested against this list.
 */
export const DIAGRAM_IDS = ['publish-pipeline', 'judging-queue', 'api-contract'] as const

export type DiagramId = (typeof DIAGRAM_IDS)[number]

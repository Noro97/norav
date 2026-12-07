import type { DiagramSpec } from '../kit/types'

/**
 * How a publish reaches the page, as `/work/norav` tells it: the CMS validates
 * every block and stores an immutable publication, the build bakes it in and
 * prerenders every route, and the page paints without asking the CMS. Once
 * idle, the page asks the CMS for a checksum and swaps in newer content.
 *
 * Wide, the three systems stand side by side and each one's steps run down.
 * Narrow, everything runs down one column, a row left empty between systems.
 */
export const PUBLISH_PIPELINE: DiagramSpec = {
  id: 'publish-pipeline',
  nodes: ['edit', 'validate', 'publication', 'bake', 'prerender', 'first-paint', 'checksum', 'swap'],
  zones: [
    { id: 'cms', nodes: ['edit', 'validate', 'publication'] },
    { id: 'build', nodes: ['bake', 'prerender'] },
    { id: 'page', nodes: ['first-paint', 'checksum', 'swap'] },
  ],
  edges: [
    { from: 'edit', to: 'validate' },
    { from: 'validate', to: 'publication' },
    { from: 'publication', to: 'bake' },
    { from: 'bake', to: 'prerender' },
    { from: 'prerender', to: 'first-paint' },
    { from: 'first-paint', to: 'checksum' },
    { from: 'checksum', to: 'cms', request: true },
    { from: 'checksum', to: 'swap' },
  ],
  layouts: {
    wide: {
      node: { width: 152, height: 40 },
      gap: { x: 64, y: 24 },
      place: {
        edit: [0, 0],
        validate: [0, 1],
        publication: [0, 2],
        bake: [1, 0],
        prerender: [1, 1],
        'first-paint': [2, 0],
        checksum: [2, 1],
        swap: [2, 2],
      },
    },
    narrow: {
      node: { width: 192, height: 36 },
      gap: { x: 0, y: 16 },
      place: {
        edit: [0, 0],
        validate: [0, 1],
        publication: [0, 2],
        bake: [0, 4],
        prerender: [0, 5],
        'first-paint': [0, 7],
        checksum: [0, 8],
        swap: [0, 9],
      },
    },
  },
  scenarios: [
    {
      id: 'publish',
      stops: ['edit', 'validate', 'publication', 'bake', 'prerender', 'first-paint', 'checksum', 'cms', 'checksum', 'swap'],
      keep: ['swap'],
    },
    { id: 'cms-down', stops: ['bake', 'prerender', 'first-paint', 'checksum', 'cms'], down: 'cms', keep: ['first-paint'] },
    { id: 'invalid', stops: ['edit', 'validate'], refused: true, keep: ['validate'] },
  ],
}

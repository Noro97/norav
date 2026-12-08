import type { DiagramSpec } from '../kit/types'

/**
 * Nova Prism's contract, as `/work/nova-prism` tells it: one OpenAPI file
 * describes all 70 REST operations and one typed file all 25 Socket.IO events.
 * The API registers its routes from the contract and refuses one that isn't in
 * it, and a test fails unless every operation is registered and has been
 * called successfully.
 *
 * The contract stands in the middle, with the test on one side and the API on
 * the other: side by side wide, one above the next narrow, in two columns so
 * each file sits over what it describes. Narrow, the test's column is the
 * right one, so its line runs clear of the contract's name.
 */
export const API_CONTRACT: DiagramSpec = {
  id: 'api-contract',
  nodes: ['operations', 'events', 'routes', 'sockets', 'test'],
  zones: [
    { id: 'contract', nodes: ['operations', 'events'] },
    { id: 'api', nodes: ['routes', 'sockets'] },
  ],
  edges: [
    { from: 'test', to: 'operations' },
    { from: 'operations', to: 'routes' },
    { from: 'events', to: 'sockets' },
  ],
  layouts: {
    wide: {
      node: { width: 152, height: 40 },
      gap: { x: 64, y: 24 },
      place: { test: [0, 0], operations: [1, 0], events: [1, 1], routes: [2, 0], sockets: [2, 1] },
    },
    narrow: {
      node: { width: 108, height: 36 },
      gap: { x: 16, y: 16 },
      place: { test: [1, 0], operations: [1, 2], events: [0, 2], routes: [1, 4], sockets: [0, 4] },
    },
  },
  scenarios: [
    { id: 'register', stops: ['operations', 'routes'], keep: ['routes'] },
    { id: 'outside', stops: ['routes', 'operations'], refused: true, keep: ['operations'] },
    { id: 'test', stops: ['test', 'operations', 'routes', 'operations', 'test'], keep: ['test'] },
  ],
}

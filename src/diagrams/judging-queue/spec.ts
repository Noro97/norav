import type { DiagramSpec } from '../kit/types'

/**
 * How Proof App judges a filmed set, as `/work/proof` tells it. At first the
 * request waited for Gemini, up to 90 seconds, and Supabase cut it off with
 * HTTP 546. Now the phone inserts a pending row, a trigger puts a job on a pgmq
 * queue, a worker calls Gemini, and the verdict comes back over Realtime, with
 * polling if that drops.
 *
 * Both are drawn, so the drawing shows the change without its motion. Wide,
 * they stand side by side: the first down one column, the second down one and
 * back up the next to the phone. Narrow, the first stands over the second,
 * which keeps its two columns in narrower boxes, so a phone's card is no taller
 * than its screen (owner, 2026-12-16; it was one column, 13 steps down). The
 * phone appears again where the verdict reaches it, so no line runs back up
 * across the steps; polling is the one line that does, through the lane.
 */
export const JUDGING_QUEUE: DiagramSpec = {
  id: 'judging-queue',
  nodes: [
    'before-phone',
    'before-request',
    'before-gemini',
    'phone',
    'row',
    'trigger',
    'job',
    'worker',
    'gemini',
    'verdict',
    'realtime',
    'phone-again',
  ],
  zones: [
    { id: 'before', nodes: ['before-phone', 'before-request', 'before-gemini'] },
    { id: 'after', nodes: ['phone', 'row', 'trigger', 'job', 'worker', 'gemini', 'verdict', 'realtime', 'phone-again'] },
  ],
  edges: [
    { from: 'before-phone', to: 'before-request' },
    { from: 'before-request', to: 'before-gemini', request: true },
    { from: 'phone', to: 'row' },
    { from: 'row', to: 'trigger' },
    { from: 'trigger', to: 'job' },
    { from: 'job', to: 'worker' },
    { from: 'worker', to: 'gemini' },
    { from: 'gemini', to: 'verdict' },
    { from: 'verdict', to: 'realtime' },
    { from: 'realtime', to: 'phone-again' },
    { from: 'phone-again', to: 'verdict', request: true, around: true },
  ],
  layouts: {
    wide: {
      node: { width: 152, height: 40 },
      gap: { x: 64, y: 24 },
      place: {
        'before-phone': [0, 0],
        'before-request': [0, 1],
        'before-gemini': [0, 2],
        phone: [1, 0],
        row: [1, 1],
        trigger: [1, 2],
        job: [1, 3],
        worker: [1, 4],
        gemini: [2, 4],
        verdict: [2, 2],
        realtime: [2, 1],
        'phone-again': [2, 0],
      },
    },
    narrow: {
      node: { width: 112, height: 32 },
      gap: { x: 16, y: 12 },
      place: {
        'before-phone': [0, 0],
        'before-request': [0, 1],
        'before-gemini': [0, 2],
        phone: [0, 4],
        row: [0, 5],
        trigger: [0, 6],
        job: [0, 7],
        worker: [0, 8],
        gemini: [1, 8],
        verdict: [1, 6],
        realtime: [1, 5],
        'phone-again': [1, 4],
      },
    },
  },
  scenarios: [
    {
      id: 'before',
      stops: ['before-phone', 'before-request', 'before-gemini', 'before-request'],
      refused: true,
      keep: ['before-request'],
    },
    {
      id: 'after',
      stops: ['phone', 'row', 'trigger', 'job', 'worker', 'gemini', 'verdict', 'realtime', 'phone-again'],
      keep: ['phone-again'],
    },
    {
      id: 'drop-realtime',
      stops: ['phone', 'row', 'trigger', 'job', 'worker', 'gemini', 'verdict', 'realtime'],
      down: 'realtime',
      resume: ['phone-again', 'verdict', 'phone-again'],
      keep: ['phone-again'],
    },
  ],
}

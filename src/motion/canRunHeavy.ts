/** The parts of `window` that canRunHeavy reads, so a test can hand it a fake. */
export interface HeavyView {
  matchMedia(query: string): { matches: boolean }
  navigator: {
    connection?: { saveData?: boolean; effectiveType?: string }
    deviceMemory?: number
    hardwareConcurrency?: number
  }
  WebGL2RenderingContext?: unknown
}

const SLOW_CONNECTIONS = new Set(['slow-2g', '2g'])
const MIN_MEMORY_GB = 4
const MIN_CORES = 4

/** Whether this machine can draw a WebGL scene at all, if only one frame of it. */
export function canDrawHeavy(view: HeavyView = window): boolean {
  const { connection, deviceMemory, hardwareConcurrency } = view.navigator
  if (connection?.saveData) return false
  if (connection?.effectiveType && SLOW_CONNECTIONS.has(connection.effectiveType)) return false
  if (deviceMemory !== undefined && deviceMemory < MIN_MEMORY_GB) return false
  if (hardwareConcurrency !== undefined && hardwareConcurrency < MIN_CORES) return false
  return view.WebGL2RenderingContext !== undefined
}

/**
 * Whether this machine should get the heavy form of something, a WebGL scene
 * rather than its drawing. Pass it to `Enhance` as `when`.
 *
 * A value the browser doesn't report passes: Safari and Firefox expose no
 * connection and no memory, and unknown is not slow. WebGL2 here means the
 * constructor exists; a context that then fails to start is for the scene to
 * handle by keeping its drawing.
 */
export function canRunHeavy(view: HeavyView = window): boolean {
  return !view.matchMedia('(prefers-reduced-motion: reduce)').matches && canDrawHeavy(view)
}

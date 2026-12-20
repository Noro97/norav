/*
 * What decides each demo's size: the classes that place its panels, and the lists that
 * fill them. The demo and its blueprint both read these, so the blueprint stays the
 * demo's size at every width and the demo's arrival moves nothing.
 */

// ── The panels ───────────────────────────────────────────────────

export const DEMO_CARD = 'case-study-card grid grid-cols-1 lg:grid-cols-2 gap-0 overflow-hidden'
/** The controls' panel, on the left from 1024 px. */
export const PANEL = 'bg-tertiary-ink/[0.02] p-6 md:p-8 space-y-5'
/** An option among a few: words in the text face, the button's radius. */
export const CHIP = 'px-2.5 py-1.5 text-caption text-center rounded-full border'
/**
 * A row of chips, in cells no narrower than the widest chip in either face. Wrapped as a flex row,
 * the chips broke where their widths summed past the row's, and the fallback face's widths are a few
 * pixels off Sofia's: at 412 px the third chip fit in one face and not the other, so the row moved
 * when the font landed. A cell's width depends only on the row's.
 */
export const CHIPS = 'grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-2'
/** Where a demo's own action stands before it comes: the button's box (button.ts), 1 px of it the blueprint's dashed edge. */
export const DEMO_ACTION = 'inline-flex items-center rounded-full px-6 py-4 type-button'

// ── Proof ────────────────────────────────────────────────────────────────────

export const PROOF_RIGHT = 'bg-tertiary-bg p-6 md:p-8 border-t lg:border-t-0 lg:border-l border-tertiary-ink/5'
export const PROOF_NODE = 'flex items-center gap-3 px-4 py-3 rounded-lg border'

export interface Activity {
  key: string
  icon: string
  /** Proof App's `BASE_POINTS`: per rep, or per second of a plank. */
  pointsPerUnit: number
  unit: 'reps' | 'seconds'
  /** The sample set this run pretends to count. */
  count: number
}

// The five activities Proof App verifies, at its own rates. The worker awards
// rate × count physio points, so that's what a run shows.
export const ACTIVITIES: Activity[] = [
  { key: 'squats', icon: 'SQ', pointsPerUnit: 5, unit: 'reps', count: 12 },
  { key: 'pushups', icon: 'PU', pointsPerUnit: 7, unit: 'reps', count: 10 },
  { key: 'jumpingJacks', icon: 'JJ', pointsPerUnit: 3, unit: 'reps', count: 15 },
  { key: 'plank', icon: 'PL', pointsPerUnit: 10, unit: 'seconds', count: 60 },
  { key: 'burpees', icon: 'BR', pointsPerUnit: 10, unit: 'reps', count: 8 },
]

/** The first is the one the demo opens with, and the one its blueprint draws. */
export const LIVENESS_CHALLENGES = ['touchNose', 'waveHand', 'thumbsUp', 'pointCamera', 'peace'] as const

export const PIPELINE_NODES = [
  { key: 'tma', nodeKey: 'proof.nodes.tma' },
  { key: 'ffmpeg', nodeKey: 'proof.nodes.ffmpeg' },
  { key: 'supabase', nodeKey: 'proof.nodes.supabase' },
  { key: 'pgmq', nodeKey: 'proof.nodes.pgmq' },
  { key: 'gemini', nodeKey: 'proof.nodes.gemini' },
  { key: 'db', nodeKey: 'proof.nodes.db' },
]

/**
 * What a save, or a run of saves, came to. Autosave reads it to say what
 * happened in the bar ("Saved 12:03", "Not saved: offline, kept on this
 * device") and to decide whether to try again on its own.
 */
export type SaveOutcome =
  /** Everything that was unsaved is saved. `wrote` is false when there was nothing to send. */
  | { kind: 'saved'; wrote: boolean }
  /** A request did not reach the server. The edits are kept on this device. */
  | { kind: 'offline' }
  /** The form's own check or the server refused it. The edits stay in the form. */
  | { kind: 'refused'; reason: string }
  /** Someone saved the same thing first. The screen offers a reload. */
  | { kind: 'conflict' }

export const NOTHING_TO_SAVE: SaveOutcome = { kind: 'saved', wrote: false }
export const SAVED: SaveOutcome = { kind: 'saved', wrote: true }
export const OFFLINE: SaveOutcome = { kind: 'offline' }

/** The order a run of saves reports in: the problem the person can act on first. */
const WEIGHT: Record<SaveOutcome['kind'], number> = { saved: 0, refused: 1, conflict: 2, offline: 3 }

/** One outcome for several saves: the worst of them, and "wrote" when any did. */
export function combineOutcomes(outcomes: SaveOutcome[]): SaveOutcome {
  let worst: SaveOutcome = NOTHING_TO_SAVE
  let wrote = false
  for (const outcome of outcomes) {
    if (outcome.kind === 'saved') wrote ||= outcome.wrote
    if (WEIGHT[outcome.kind] > WEIGHT[worst.kind]) worst = outcome
  }
  return worst.kind === 'saved' ? { kind: 'saved', wrote } : worst
}

/** The words for the bar after "Not saved: ". */
export function failureReason(outcome: Exclude<SaveOutcome, { kind: 'saved' }>): string {
  switch (outcome.kind) {
    case 'offline':
      return 'offline, kept on this device'
    case 'conflict':
      return 'changed somewhere else'
    case 'refused':
      return outcome.reason
  }
}

/** "1 field needs a fix", "3 fields need a fix". */
export function fixReason(count: number): string {
  return count === 1 ? '1 field needs a fix' : `${count} fields need a fix`
}

/** "12:03", in the reader's zone, for "Saved 12:03". */
export function clockTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

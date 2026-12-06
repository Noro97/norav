/**
 * How much a piece of motion may move. `gentle` is for readers who asked the
 * OS for less motion: nothing travels or slides, but a change of state still
 * shows. There is no `none`; the static drawing is what a reader gets before
 * any motion arrives, not a mode.
 */
export type MotionMode = 'full' | 'gentle'

/** What a started motion hands back. `Enhance` calls these; the motion never decides on its own when to run. */
export interface MotionHandle {
  /** Runs or resumes. Called each time the element is back on screen in a visible tab, so it must not restart a motion that has finished. */
  play(): void
  /** Holds the motion where it is. */
  pause(): void
  /** Ends the motion and leaves the drawing as the server rendered it. */
  stop(): void
}

/** A motion module, as its lazy chunk exports it. `start` sets the motion up paused. */
export interface MotionModule {
  start(root: HTMLElement, options: { mode: MotionMode }): MotionHandle
}

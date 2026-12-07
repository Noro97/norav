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
  /**
   * Ends the motion and leaves the drawing as the server rendered it, with every
   * listener, animation and attribute the motion added gone: `Enhance` stops and
   * starts a module again when the reader's motion setting changes, and twice on
   * mount under StrictMode. What `start` took from the static form and hasn't
   * used yet goes back: a diagram's motion takes `data-ready` off its root and
   * puts back as `data-pending` a press it hasn't played (`src/diagrams/kit/motion.ts`).
   */
  stop(): void
}

/**
 * A motion module, as its lazy chunk exports it. `start` sets the motion up
 * paused. Whatever the static form kept for it, such as a diagram's press made
 * before the chunk arrived, `start` takes, and the first `play` plays once.
 */
export interface MotionModule {
  start(root: HTMLElement, options: { mode: MotionMode }): MotionHandle
}

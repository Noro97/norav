/*
 * A diagram as data: what is in it, how it is laid out at each width, and
 * what its buttons send through it. The kit draws the SVG from this, and the
 * diagram's motion reads the same description, so the packet runs where the
 * arrows are.
 */

export interface Point {
  x: number
  y: number
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** An arrow. `to` is a node, or a zone: a request to a whole system rather than one step of it. */
export interface EdgeSpec {
  from: string
  to: string
  /** A request and its answer, drawn dashed, rather than the flow itself. */
  request?: boolean
  /**
   * To a node, run through the lane right of everything, as a line to a whole
   * system does, rather than straight or through the gap between columns: for
   * a line back up a column that would cross the steps between.
   */
  around?: boolean
}

/** A box drawn around some nodes, named in the drawing: the system they run in. */
export interface ZoneSpec {
  id: string
  nodes: readonly string[]
}

/** One layout: every node on a grid of equal cells, the first column and row being 0. */
export interface LayoutSpec {
  node: { width: number; height: number }
  gap: { x: number; y: number }
  place: Readonly<Record<string, readonly [column: number, row: number]>>
}

/**
 * What one button sends through the diagram. The packet lands on each stop in
 * turn; two stops in a row are the two ends of an edge, in either direction.
 */
export interface ScenarioSpec {
  id: string
  stops: readonly string[]
  /**
   * A zone or a node that is down for the whole run. A packet sent to it is
   * lost at its edge, so `stops` end there.
   */
  down?: string
  /**
   * Where the run carries on after the loss, as something else takes over:
   * stops along arrows again, from a stop the lost packet never reached.
   */
  resume?: readonly string[]
  /** The last stop refuses the packet. */
  refused?: boolean
  /** What stays lit once the run is over. */
  keep: readonly string[]
}

export interface DiagramSpec {
  id: string
  /** In the order the steps happen, which is the order the hidden list reads them. */
  nodes: readonly string[]
  zones: readonly ZoneSpec[]
  edges: readonly EdgeSpec[]
  /** `wide` from 768 px, `narrow` below. */
  layouts: { wide: LayoutSpec; narrow: LayoutSpec }
  scenarios: readonly ScenarioSpec[]
}

/** A layout worked out: every box, every arrow's line, and the size of the drawing. */
export interface Drawn {
  width: number
  height: number
  nodes: Readonly<Record<string, Box>>
  zones: Readonly<Record<string, Box>>
  /** Keyed `from>to`, as the spec names them. */
  edges: Readonly<Record<string, readonly Point[]>>
}

/** The words a diagram needs in one language. */
export interface DiagramLabels {
  nodes: Readonly<Record<string, string>>
  zones: Readonly<Record<string, string>>
  /** Each button's label. */
  scenarios: Readonly<Record<string, string>>
  /** What each run shows, said to a screen reader once it's over. */
  outcomes: Readonly<Record<string, string>>
}

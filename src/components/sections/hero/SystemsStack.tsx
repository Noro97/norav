import type { CSSProperties } from "react";
import { Enhance } from "@/motion/Enhance";
import { STACK, landingY, partOffset, planeY, startY } from "./stack-geometry";

const loadMotion = () => import("@/motion/lazy/systems-stack");

const { x, halfWidth, halfDepth, thickness } = STACK;

/** Drawn from the bottom up, so each plane covers the back of the one below. */
const BOTTOM_UP = Array.from(
  { length: STACK.planes },
  (_, i) => STACK.planes - 1 - i,
);

const PORT = { halfWidth: 8, halfDepth: 4 };

/** A rhombus around the axis at `y`: a plane's face, or the port the request lands on. */
const rhombus = (y: number, a: number, b: number) =>
  `M${x - a} ${y}L${x} ${y - b}L${x + a} ${y}L${x} ${y + b}Z`;

/** The two sides that show below a face, as one band. */
const sides = (y: number) =>
  `M${x - halfWidth} ${y}L${x} ${y + halfDepth}L${x + halfWidth} ${y}V${y + thickness}L${x} ${y + halfDepth + thickness}L${x - halfWidth} ${y + thickness}Z`;

/** Hairlines dividing a face into `cells` by `cells` tiles, parallel to its edges: the interface's grid. */
function tiles(y: number, cells: number) {
  let d = "";
  for (let k = 1; k < cells; k++) {
    const [a, b] = [(halfWidth * k) / cells, (halfDepth * k) / cells];
    d += `M${x - halfWidth + a} ${y + b}l${halfWidth} ${-halfDepth}M${x - halfWidth + a} ${y - b}l${halfWidth} ${halfDepth}`;
  }
  return d;
}

/** Four, so every coordinate comes out exact and the path needs no rounding. */
const INTERFACE_TILES = 4;

/**
 * "Systems under the interface": four planes, the interface on top and what
 * serves it below. It has no words, so it claims nothing. The packet and the
 * outlines that light as it lands start hidden; they are the motion's, and the
 * drawing is complete without them. Under reduced motion the stack is parted
 * from the first paint.
 */
export function SystemsDrawing() {
  return (
    <svg
      data-drawing="systems-stack"
      aria-hidden="true"
      viewBox={`0 0 ${STACK.width} ${STACK.height}`}
      width={STACK.width}
      height={STACK.height}
      className="block h-auto w-full [&_path]:[vector-effect:non-scaling-stroke]"
    >
      {BOTTOM_UP.map((plane) => (
        <g
          key={plane}
          data-plane={plane}
          className="motion-reduce:translate-y-(--part)"
          style={{ "--part": `${partOffset(plane)}px` } as CSSProperties}
        >
          <path
            d={sides(planeY(plane))}
            className="fill-tertiary-card stroke-tertiary-ink/20"
          />
          <path
            d={rhombus(planeY(plane), halfWidth, halfDepth)}
            className={
              plane === 0
                ? "fill-tertiary-raised stroke-tertiary-ink/60"
                : "fill-tertiary-raised stroke-tertiary-ink/35"
            }
          />
          {plane === 0 && (
            <path
              d={tiles(planeY(plane), INTERFACE_TILES)}
              className="fill-none stroke-tertiary-ink/15"
            />
          )}
          <path
            d={rhombus(landingY(plane), PORT.halfWidth, PORT.halfDepth)}
            className="fill-none stroke-tertiary-ink/50"
          />
          <path
            data-glow=""
            d={rhombus(planeY(plane), halfWidth, halfDepth)}
            opacity={0}
            className="fill-none stroke-secondary-400"
          />
        </g>
      ))}
      <g data-packet="" opacity={0}>
        <circle cx={x} cy={startY} r={9} className="fill-secondary-500/30" />
        <circle cx={x} cy={startY} r={3.5} className="fill-secondary-400" />
      </g>
    </svg>
  );
}

/** The drawing, with its motion arriving after the page has loaded. */
export function SystemsStack({ className }: { className?: string }) {
  return (
    <Enhance load={loadMotion} className={className}>
      <SystemsDrawing />
    </Enhance>
  );
}

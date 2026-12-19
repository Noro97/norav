/**
 * A grid of glowing rounded squares for the hero. Each cell has a phase of its own: its contour opens
 * from a point to the cell's full width and closes again, two colours chase each other round it, and
 * where two open cells touch, their lines add up to a bright seam.
 *
 * Our own code. The owner pointed at React Bits Pro's "Squircle Shift" for the look; its source is
 * paid, may not be published, and was not read.
 */
export const SQUIRCLES = `#version 300 es
precision highp float;

const float TAU = 6.28318530718;
/* Cells along the box's shorter side, and the widest a cell gets, in the buffer's own pixels. */
const float CELLS = 7.5;
/* The half-width of a line, in cells. */
const float LINE = 0.016;
/* How far the second colour's line stands inside the first. */
const float APART = 0.028;

uniform vec2 u_size;
uniform float u_time;
uniform vec3 u_ground;
uniform vec3 u_lead;
uniform vec3 u_trail;
uniform vec3 u_hot;
/* Where the pointer is, in the box from its top left corner, and how strongly it is felt. */
uniform vec3 u_pointer;

out vec4 fragColor;

float hash(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float line(float distance, float width) {
  return width * width / (distance * distance + width * width);
}

vec3 cellLight(vec2 cell, vec2 at, vec2 pointer) {
  vec2 q = at - cell - 0.5;
  vec2 away = abs(q);
  /* Nothing of a cell reaches past its neighbours, so four cells are enough for any pixel. */
  float reach = 1.0 - smoothstep(0.55, 1.0, max(away.x, away.y));
  if (reach == 0.0) return vec3(0.0);

  float seed = hash(cell);
  float open = 0.5 + 0.5 * sin(u_time * 0.55 + seed * TAU);
  float radius = 0.5 * smoothstep(0.02, 0.8, open);

  /* Slow weather over the grid, so the bright cells come in drifts and most stay faint. */
  float weather = 0.5 + 0.25 * sin(cell.x * 0.9 + u_time * 0.21) + 0.25 * sin(cell.y * 1.3 - cell.x * 0.4 - u_time * 0.17);
  float share = weather * (0.4 + 0.6 * hash(cell + 17.0));
  float lit = 0.1 + 3.4 * share * share;
  vec2 reachOut = cell + 0.5 - pointer;
  lit += 1.2 * u_pointer.z * exp(-dot(reachOut, reachOut) * 0.55);

  /* Round while it is small, squarer as it opens. */
  float power = mix(2.0, 5.0, radius * 2.0);
  float contour = pow(pow(away.x, power) + pow(away.y, power), 1.0 / power);

  float turn = atan(q.y, q.x) - u_time * (0.5 + 0.3 * seed) - seed * TAU * 3.0;
  /* Clamped: a driver's cosine may step past 1, and a power of less than 0 is undefined. */
  float ahead = clamp(0.5 + 0.5 * cos(turn), 0.0, 1.0);
  float lead = pow(ahead, 2.6);
  float trail = pow(1.0 - ahead, 2.6);

  float outer = contour - radius;
  float inner = outer + APART * smoothstep(0.0, 0.3, radius);
  float first = line(outer, LINE) + 0.16 * line(outer, LINE * 6.0);
  float second = line(inner, LINE) + 0.16 * line(inner, LINE * 6.0);
  vec3 light = u_lead * first * (0.05 + lead) + u_trail * second * (0.05 + trail);
  light += u_hot * first * first * lead * lead * 0.55;
  return light * lit * reach;
}

void main() {
  float cellSize = min(u_size.x, u_size.y) / CELLS;
  vec2 drift = vec2(0.035, -0.02) * u_time;
  vec2 fromTop = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y);
  vec2 at = fromTop / cellSize + drift;
  vec2 pointer = u_pointer.xy * u_size / cellSize + drift;

  vec2 corner = floor(at - 0.5);
  vec3 light = cellLight(corner, at, pointer) + cellLight(corner + vec2(1.0, 0.0), at, pointer)
    + cellLight(corner + vec2(0.0, 1.0), at, pointer) + cellLight(corner + vec2(1.0), at, pointer);

  vec3 glow = 1.0 - exp(-1.7 * light);
  /* A grain too fine to see, which keeps the soft edges from banding. */
  float grain = (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  fragColor = vec4(u_ground + (1.0 - u_ground) * glow + grain, 1.0);
}`

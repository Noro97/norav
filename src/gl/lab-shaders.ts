import { ART, GLASS, TILT, VESSELS, WIRE_RADIUS, wireSegments } from '@/components/sections/lab-specimen/geometry'

/*
 * The specimen's two shaders, written from the same geometry the poster
 * draws. Both map a pixel to the drawing's box through `u_art` (its left and
 * top in buffer pixels, and its scale), so they land where the poster does.
 *
 * Uniforms: `u_size` the buffer; `u_ground`, `u_ink`, `u_copper` and `u_rust`
 * the palette; `u_lamp` the pointer's light, a world position and how strong.
 */

const f = (value: number) => (Number.isInteger(value) ? `${value}.0` : `${Math.round(value * 100) / 100}`)
/** The camera's tilt to the poster's precision: two decimals would drift it off the rims. */
const exact = (value: number) => value.toFixed(6)

const segments = wireSegments()
const vessels = VESSELS.map(({ x, height, radius }) => `vec3(${f(x)},${f(height)},${f(radius)})`).join(',')
const wire = segments.map((segment) => `vec4(${segment.map(f).join(',')})`).join(',')
const COUNT = VESSELS.length
const SPACING = VESSELS[1]!.x - VESSELS[0]!.x

/** The box the specimen fills, wire and glass, so a ray that misses it costs nothing. */
const MARGIN = WIRE_RADIUS + 4
const wirePoints = segments.flatMap(([x1, y1, x2, y2]) => [
  [x1, y1],
  [x2, y2],
])
const xs = [...wirePoints.map(([x]) => x!), ...VESSELS.flatMap(({ x, radius }) => [x - radius, x + radius])]
const top = Math.max(...wirePoints.map(([, y]) => y!), ...VESSELS.map(({ height }) => height))
const depth = Math.max(...VESSELS.map(({ radius }) => radius)) + MARGIN
const LOW = [Math.min(...xs) - MARGIN, -2, -depth].map(f).join(', ')
const HIGH = [Math.max(...xs) + MARGIN, top + MARGIN, depth].map(f).join(', ')

const PRELUDE = `#version 300 es
precision highp float;
uniform vec2 u_size;
uniform vec4 u_art;
uniform vec3 u_ground, u_ink, u_copper, u_rust;
uniform vec4 u_lamp;
out vec4 color;
const float SN = ${exact(TILT.sin)}, CS = ${exact(TILT.cos)};
const vec3 V[${COUNT}] = vec3[${COUNT}](${vessels});
const vec4 W[${segments.length}] = vec4[${segments.length}](${wire});
vec2 art() {
  vec2 px = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y);
  vec2 a = (px - u_art.xy) / u_art.z;
  return vec2(a.x - ${f(ART.width / 2)}, ${f(ART.ground)} - a.y);
}
float seg(vec2 p, vec4 s, out vec2 q) {
  vec2 ab = s.zw - s.xy;
  q = s.xy + ab * clamp(dot(p - s.xy, ab) / dot(ab, ab), 0.0, 1.0);
  return length(p - q);
}
float wire(vec2 p, out vec2 near) {
  float d = 1e5;
  for (int i = 0; i < ${segments.length}; i++) {
    vec2 q;
    float e = seg(p, W[i], q);
    if (e < d) { d = e; near = q; }
  }
  return d;
}
`

/** Raymarched glass: a march through each wall it meets, lit from the upper left, and in rust from the pointer. */
export const SPECIMEN = `${PRELUDE}
const vec3 R = vec3(1.0, 0.0, 0.0), U = vec3(0.0, CS, -SN), D = vec3(0.0, -SN, -CS);
const vec3 KEY = normalize(vec3(-0.55, 0.75, 0.38));
float vessel(vec3 p, vec3 v) {
  p.x -= v.x;
  float r = length(p.xz);
  vec2 o = vec2(r - v.z, abs(p.y - v.y * 0.5) - v.y * 0.5);
  float outer = min(max(o.x, o.y), 0.0) + length(max(o, 0.0));
  float top = v.y + 10.0;
  vec2 i = vec2(r - v.z + ${f(GLASS.wall)}, abs(p.y - (top + ${f(GLASS.base)}) * 0.5) - (top - ${f(GLASS.base)}) * 0.5);
  float inner = min(max(i.x, i.y), 0.0) + length(max(i, 0.0));
  return max(outer, -inner);
}
float glass(vec3 p) {
  float cell = p.x / ${f(SPACING)} + ${f(COUNT / 2)};
  float c = clamp(floor(cell), 0.0, ${f(COUNT - 1)});
  float n = clamp(c + (fract(cell) < 0.5 ? -1.0 : 1.0), 0.0, ${f(COUNT - 1)});
  return min(vessel(p, V[int(c)]), vessel(p, V[int(n)]));
}
vec3 normal(vec3 p) {
  vec2 e = vec2(0.05, -0.05);
  return normalize(e.xyy * glass(p + e.xyy) + e.yyx * glass(p + e.yyx) + e.yxy * glass(p + e.yxy) + e.xxx * glass(p + e.xxx));
}
vec3 lit(vec3 p, vec3 n, float shine, float spread) {
  vec3 to = u_lamp.xyz - p;
  float fall = u_lamp.w / (1.0 + dot(to, to) / 9000.0);
  float rust = pow(max(dot(reflect(D, n), normalize(to)), 0.0), spread) + max(dot(n, normalize(to)), 0.0) * 0.25;
  float key = pow(max(dot(reflect(D, n), KEY), 0.0), spread * 2.0);
  return u_ink * key * shine + u_rust * rust * fall;
}
void main() {
  vec2 s = art();
  vec3 ro = s.x * R + s.y * U - 400.0 * D;
  vec3 col = u_ground;
  vec3 lo = vec3(${LOW}), hi = vec3(${HIGH});
  // D.x is 0, so x is a plain range check below; the slabs are y and z only.
  vec2 t0 = (lo.yz - ro.yz) / D.yz, t1 = (hi.yz - ro.yz) / D.yz;
  vec2 tn = min(t0, t1), tf = max(t0, t1);
  float near = max(tn.x, tn.y), far = min(tf.x, tf.y);
  if (s.x < lo.x || s.x > hi.x || near > far) { color = vec4(col, 1.0); return; }
  vec2 closest;
  float tw = -ro.z / D.z;
  vec3 pw = ro + D * tw;
  float dw = wire(pw.xy, closest);
  float pixel = 1.0 / u_art.z;
  float cover = 1.0 - smoothstep(${f(WIRE_RADIUS)} - pixel, ${f(WIRE_RADIUS)} + pixel, dw);
  float end = cover > 0.0 ? tw : far;
  float t = near, pass = 1.0;
  for (int k = 0; k < 56 && t < end; k++) {
    vec3 p = ro + D * t;
    float d = glass(p);
    if (abs(d) < 0.08) {
      vec3 n = normal(p);
      float facing = abs(dot(n, D));
      float edge = pow(1.0 - facing, 4.0);
      col += pass * (u_ink * edge * 0.5 + lit(p, n, 0.9, 30.0) + u_rust * edge * u_lamp.w * 0.08);
      pass *= 0.82;
      t += ${f(GLASS.wall * 1.4)} / max(facing, 0.35);
      continue;
    }
    t += max(abs(d), 0.08);
  }
  if (cover > 0.0) {
    vec2 off = (pw.xy - closest) / ${f(WIRE_RADIUS)};
    vec3 n = normalize(vec3(off, sqrt(max(1.0 - dot(off, off), 0.0))));
    vec3 tube = u_copper * (0.55 + 0.6 * max(dot(n, KEY), 0.0)) + lit(pw, n, 0.5, 18.0);
    col = mix(col, tube, pass * cover);
  }
  color = vec4(col, 1.0);
}
`

/** The cheap one: contour lines around the specimen's silhouette, brighter and rust near the pointer. */
export const CONTOUR = `${PRELUDE}
float box(vec2 p, vec3 v) {
  float rim = v.z * SN;
  vec2 q = abs(p - vec2(v.x, v.y * CS * 0.5)) - vec2(v.z - rim, v.y * CS * 0.5);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rim;
}
void main() {
  vec2 s = art();
  vec2 near;
  float d = wire(vec2(s.x, s.y / CS), near) - ${f(WIRE_RADIUS)};
  for (int i = 0; i < ${COUNT}; i++) d = min(d, box(s, V[i]));
  float k = d / 9.0;
  float line = 1.0 - smoothstep(0.0, fwidth(k) * 1.5, abs(fract(k + 0.5) - 0.5));
  vec2 px = gl_FragCoord.xy;
  float rim = min(min(px.x, u_size.x - px.x), min(px.y, u_size.y - px.y));
  float fade = exp(-max(d, 0.0) / 70.0) * step(0.0, d) * smoothstep(0.0, 0.15 * min(u_size.x, u_size.y), rim);
  vec2 lamp = vec2(u_lamp.x, u_lamp.y * CS - u_lamp.z * SN);
  float glow = u_lamp.w * exp(-dot(s - lamp, s - lamp) / 12800.0);
  vec3 ink = mix(u_ink * 0.16, u_rust * 0.7, glow);
  color = vec4(u_ground + ink * line * fade, 1.0);
}
`

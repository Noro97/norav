import { LOGO_BOX, SAMPLE } from '@/components/sections/lab/logo/geometry'
import { FIELD_FILL } from './field'

/*
 * The shader of zanwei/glass-icon-reveal ((c) 2026 Zanwei Guo, LICENSE.md beside this file), for a dark
 * page: its light look, its controls and its own background are left out, and it draws over the page's.
 *
 * Lengths are in half-tiles, so the tile spans -1 to 1. Colour leaves it premultiplied.
 */

const f = (value: number) => (Number.isInteger(value) ? `${value}.0` : value.toFixed(4))
/** The sample in the flask, in half-widths of the logo from its centre, out to the middle of the gap round it. */
const HALF = LOGO_BOX.width / 2
const GAP = 12
const SAMPLE_AT = [
  (SAMPLE.x + SAMPLE.size / 2 - LOGO_BOX.x - HALF) / HALF,
  (LOGO_BOX.y + LOGO_BOX.height / 2 - SAMPLE.y - SAMPLE.size / 2) / HALF,
]
  .map(f)
  .join(',')
const SAMPLE_REACH = f((SAMPLE.size / 2 + GAP) / HALF)

export const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  gl_Position = vec4(corner * 4.0 - 1.0, 0.0, 1.0);
}`

export const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uCenter;
uniform float uTile;
uniform sampler2D uField;
uniform float uPlateScale, uShapeN, uOptics, uPlateAlpha, uLogoHalf, uBold, uHaze, uFrost, uDome, uDrop;
uniform float uBare, uReach, uCornerOn, uDissolve, uBevel;
uniform vec2 uRipple;
uniform vec3 uPlate, uInk, uAccent;
out vec4 outColor;

const float DEPTH = 1.0, DISPERSION = 1.5, BLEED = 1.1, TILT = 0.2, SMEAR = 2.0, WIDEN = 1.6, FOCUS = 0.5, PULL = 1.7;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const vec3 RIM = vec3(0.80, 0.87, 0.97);

// The logo at q. near is how much of the page one pixel covers there.
vec4 logoAt(vec2 q, float haze, float near) {
  float k = ${f(FIELD_FILL / 2)} / uLogoHalf;
  float d = texture(uField, vec2(0.5 + q.x * k, 0.5 - q.y * k)).r / k;
  float w = 0.75 * near + haze;
  vec2 to = abs(q / uLogoHalf - vec2(${SAMPLE_AT}));
  vec3 c = mix(uAccent, uInk, step(${SAMPLE_REACH}, max(to.x, to.y)));
  return vec4(c, 1.0 - smoothstep(-w, w, d - uBold * uLogoHalf));
}

// A superellipse: the distance to its rim, negative within, with the way out and how far along it p is.
float shape(vec2 p, out vec2 outward, out float g, out vec2 slope) {
  vec2 a = max(abs(p / uPlateScale), vec2(1e-6));
  g = pow(pow(a.x, uShapeN) + pow(a.y, uShapeN), 1.0 / uShapeN);
  slope = sign(p) * pow(a, vec2(uShapeN - 1.0)) * pow(max(g, 1e-6), 1.0 - uShapeN);
  float steep = max(length(slope), 1e-6);
  outward = slope / steep;
  return (g - 1.0) / steep * uPlateScale;
}

float contourRadius(vec2 p) {
  vec2 a = max(abs(p / uPlateScale), vec2(1e-4));
  vec2 a1 = pow(a, vec2(uShapeN - 1.0));
  vec2 a2 = pow(a, vec2(uShapeN - 2.0));
  float k = (uShapeN - 1.0) * (a2.x * a1.y * a1.y + a2.y * a1.x * a1.x) / pow(max(dot(a1, a1), 1e-30), 1.5);
  return uPlateScale / max(k, 1e-3);
}

// Where the glass x of the way across its rounded edge looks: a slab whose edge is a quarter-round of
// radius band. A straight-down sight line meets it tilted, bends inward by Snell's law, and reaches the
// logo's plane that much nearer the middle.
vec2 refracted(float x, float band, float index, float radius, vec2 outward, vec2 p, float pull) {
  float u = clamp(1.0 - x, 0.0, 0.995);
  float z = 0.3 * DEPTH + band * sqrt(1.0 - u * u);
  float off = pull * z * tan(asin(u) - asin(u / index));
  off /= 1.0 + off / (6.0 * radius);
  return p - (outward * off + p * uDome * (1.0 - min(dot(p, p) / (uPlateScale * uPlateScale), 1.0))) * uOptics;
}

float bump(float x, float c, float w) { float d = (x - c) / w; return exp(-0.5 * d * d); }
// Red at 0 to violet at 1, weighted so an edge fringes gold and orange on one side, cyan and blue on the other.
vec3 spectrum(float x) {
  return vec3(bump(x, 0.34, 0.2) + 0.08 * bump(x, 0.93, 0.05), bump(x, 0.58, 0.1), bump(x, 0.8, 0.11));
}

void main() {
  float px = 2.0 / uTile;
  // Never quite the middle, which has no way out to point along.
  vec2 p = (gl_FragCoord.xy - uCenter) * px + 1e-4;
  vec4 logo = logoAt(p, uHaze, px);
  vec4 bare = vec4(logo.rgb, 1.0) * logo.a * uBare;

  vec2 outward, slope;
  float g;
  float sd = shape(p, outward, g, slope);
  float s = -sd;
  vec2 pq = p * p;
  // 1 on the diagonals, 0 on the axes: the corners of the tile, where curved glass bends light hardest.
  float diagonal = 4.0 * pq.x * pq.y / max((pq.x + pq.y) * (pq.x + pq.y), 1e-6);
  float facing = 4.0 * outward.x * outward.x * outward.y * outward.y;
  float tilt = mix(1.0 - TILT, 1.0, smoothstep(-0.02, 0.02, p.x * p.y));
  float corner = tilt * max(smoothstep(0.1, 0.9, facing), smoothstep(0.15, 0.75, diagonal)) * uCornerOn;
  float radius = contourRadius(p);
  vec2 way = normalize(mix(outward, p / max(length(p), 1e-4), 0.2));
  float pull = 1.0 + 0.4 * (PULL - 1.0) * corner;
  float band = max(uReach, 0.004) * (1.0 + WIDEN * corner);
  float across = clamp(s / band, 0.0, 1.0);
  // Round a corner every sight line meets at one point in along the diagonal, so a stroke near it spreads round it.
  vec2 focus = sign(p) * (pow(0.5, 1.0 / uShapeN) - FOCUS * 0.7071) * uPlateScale;
  // How much of the logo one pixel sees through the glass, so it is filtered where the glass compresses it.
  vec2 seen = refracted(across, band, 1.5, radius, way, p, pull);
  float near = max(max(length(dFdx(seen)), length(dFdy(seen))), 0.25 * px);

  // Round the glass: the ripple its landing sends out, and a little light at its edge.
  float ring = (sd - (uRipple.x - 1.0) * uPlateScale) / 0.022;
  float ripple = uRipple.y * exp(-ring * ring) * 0.07 * (0.55 + 0.45 * dot(outward, vec2(-0.53, 0.848)));
  float outside = max(sd, 0.0) / uPlateScale;
  float halo = (0.5 + 0.5 * uDrop) * (0.26 * exp(-outside / 0.025) + 0.06 * exp(-outside / 0.12)) * step(0.0, sd);
  vec4 around = vec4(RIM * halo + ripple, halo);

  vec4 tile = around;
  float soft = px + uHaze * 0.8 + 0.06 * uDissolve * uPlateScale;
  if (sd < soft) {
    float bevel = max(uBevel, 0.004) * uPlateScale;
    float x = clamp(s / bevel, 0.0, 1.0);
    // The surface the light falls on: flat towards the face, steep at the rim, a second lower step inside it.
    float y = 1.0 - x;
    float steep = min(pow(y, 1.6) * pow(max(1.0 - pow(y, 2.6), 1e-4), 1.0 / 2.6 - 1.0), 25.0);
    float t = clamp((s - bevel * 0.62) / (bevel * 0.22), -1.0, 1.0);
    float lower = 0.57 * cos(t * 1.5708) * step(abs(t), 0.999);
    vec2 grad = -(steep + lower) * outward - uDome * 2.0 * g * slope * step(g, 1.0);

    float haze = uHaze + 0.05 * length(seen - p) + min(0.012 * BLEED * uOptics * (1.0 - across) * near / px, 0.04);
    float streak = 0.35 * SMEAR * bevel * mix(0.15, 1.0, smoothstep(0.1, 0.9, facing)) * pow(1.0 - across, 1.5) * uOptics;
    float face = 0.012 * DISPERSION * smoothstep(0.7, 1.0, across) * uOptics;
    vec2 tangent = vec2(-outward.y, outward.x);
    vec3 sum = vec3(0.0), weights = vec3(0.0);
    // Twenty wavelengths, each bent by its own index, so colour parts where the edge bends the view most.
    for (int i = 0; i < 20; i++) {
      float lambda = (float(i) + 0.5) / 20.0;
      float c = DISPERSION * (1.0 - 2.0 * lambda);
      vec2 at = p + tangent * (streak * 2.0 * (fract(float(i) * 0.618034 + 0.31) - 0.5));
      vec2 sight = refracted(across, band, 1.5 + 0.06 * c, radius, way, at, pull);
      vec2 meets = focus - sign(p) * (0.7071 * 0.056 * BLEED * c * uPlateScale);
      float turn = (1.0 - across) * smoothstep(0.0, 0.09 * (1.0 + 0.6 * c), across);
      sight = mix(sight, mix(at, meets, turn), corner * uOptics);
      sight *= 1.0 + face * (1.0 - 2.0 * lambda) * (lambda > 0.5 ? 1.0 : 0.5);
      vec4 l = logoAt(sight, haze + 0.12 * streak + face * 0.5 * max(c, 0.0), near);
      vec3 w = spectrum(lambda);
      sum += mix(uPlate, l.rgb, l.a) * w;
      weights += w;
    }
    vec3 through = sum / weights;
    float light = dot(through, LUMA);
    // Richer colour where the logo shows, and the bare glass keeps the page's own.
    through = clamp(light + (through - light) * (1.0 + 0.85 * uOptics * smoothstep(0.08, 0.2, light)), 0.0, 1.0);
    // A young droplet is milky, and clears as it grows.
    through = mix(through, uPlate + 0.1, uFrost * 0.45 * (1.0 - smoothstep(0.25, 0.75, light)));

    float lit = pow(1.0 - uDissolve, 1.5);
    vec3 normal = normalize(vec3(-grad, 1.0));
    float edge = pow(1.0 - normal.z, 1.5);
    float side = dot(outward, vec2(-0.622, 0.783));
    vec3 rim = RIM * edge * (0.35 + 0.65 * max(side, -side * 0.8)) * (1.0 + 0.8 * uDrop) * 0.65;
    float key = pow(max(dot(normal, vec3(-0.2535, 0.338, 0.9064)), 0.0), 140.0) * 0.8 * smoothstep(0.0, 0.25, y);
    vec3 glass = through * (1.0 - 0.25 * edge) + (rim + key) * lit;
    glass = mix(glass, RIM, uDrop * 0.4 * (1.0 - smoothstep(0.0, 0.1 * uPlateScale, s)));
    tile = mix(around, vec4(glass, 1.0), clamp(0.5 - sd / soft, 0.0, 1.0));
  }
  // Nothing reaches the canvas's own edge, so it never shows.
  vec2 margin = min(gl_FragCoord.xy, uCenter * 2.0 - gl_FragCoord.xy) / uCenter;
  outColor = mix(bare, tile, uPlateAlpha) * smoothstep(0.0, 0.12, min(margin.x, margin.y));
}`

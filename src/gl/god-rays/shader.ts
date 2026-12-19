/*
 * God Rays from Paper Shaders 0.0.84 (https://shaders.paper.design/god-rays), Copyright 2026 Paper,
 * Apache-2.0: LICENSE and NOTICE are beside this file.
 *
 * Changed from the original: its default preset is written in rather than passed as uniforms, the
 * randomness comes from its own `hash21` instead of a noise image, the background is the page's
 * ground, the precision is high, and the rays start just above the middle of the top edge whatever the box's proportions.
 */
export const GOD_RAYS = `#version 300 es
// God Rays, Paper Shaders, Copyright 2026 Paper, Apache-2.0, https://shaders.paper.design (changed)
precision highp float;

#define TWO_PI 6.28318530718
#define COLORS 4

const vec4 RAYS[COLORS] = vec4[COLORS](
  vec4(0.651, 0.0, 1.0, 0.431),
  vec4(0.384, 0.0, 1.0, 0.941),
  vec4(1.0),
  vec4(0.2, 1.0, 0.961, 1.0)
);
const vec3 BLOOM_COLOR = vec3(0.0, 0.0, 1.0);
const float DENSITY = 0.3;
const float SPOTTY = 0.3;
const float MID_SIZE = 0.2;
const float MID_INTENSITY = 0.4;
const float INTENSITY = 0.8;
const float BLOOM = 0.4;
/* How far above the top edge they start, in the box's shorter side. */
const float LIFT = 0.05;

uniform vec2 u_size;
uniform float u_time;
uniform vec3 u_ground;

out vec4 fragColor;

vec2 rotate(vec2 uv, float th) {
  return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv;
}

float hash11(float p) {
  p = fract(p * 0.3183099) + 0.1;
  p *= p + 19.19;
  return fract(p * p);
}

float hash21(vec2 p) {
  p = fract(mod(p, 100.0) * vec2(0.3183099, 0.3678794)) + 0.1;
  p += dot(p, p + 19.19);
  return fract(p.x * p.y);
}

float valueNoise(vec2 st) {
  vec2 i = floor(st);
  vec2 f = fract(st);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float x1 = mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x);
  float x2 = mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x);
  return mix(x1, x2, u.y);
}

float raysShape(vec2 uv, float r, float freq, float intensity) {
  float a = atan(uv.y, uv.x);
  float left = pow(valueNoise(vec2(a * freq, r)), intensity);
  float right = pow(valueNoise(vec2(fract(a / TWO_PI) * TWO_PI * freq, r)), intensity);
  return mix(right, left, smoothstep(-0.15, 0.15, uv.x));
}

void main() {
  float unit = min(u_size.x, u_size.y);
  vec2 uv = (gl_FragCoord.xy - vec2(0.5 * u_size.x, u_size.y)) / unit - vec2(0.0, LIFT);
  float t = 0.2 * u_time;
  float radius = length(uv);
  float spots = 6.5 * SPOTTY;
  float intensity = 4.0 - 3.0 * INTENSITY;
  float density = 6.0 * DENSITY;

  float midSize = 10.0 * MID_SIZE;
  float middle = pow(MID_INTENSITY, 0.3) * (1.0 - smoothstep(0.02 * midSize, midSize, 3.0 * radius));
  middle = pow(middle, 5.0);

  vec3 light = vec3(0.0);
  float cover = 0.0;
  for (int i = 0; i < COLORS; i++) {
    float n = float(i);
    vec2 turned = rotate(uv, n + 1.0);
    float r1 = radius * (1.0 + 0.4 * n) - 3.0 * t;
    float r2 = 0.5 * radius * (1.0 + spots) - 2.0 * t;
    float f = mix(1.0, 3.0 + 0.5 * n, hash11(n * 15.0)) * density;

    float ray = raysShape(turned, r1, 5.0 * f, intensity);
    ray *= raysShape(turned, r2, 4.0 * f, intensity);
    ray += (1.0 + 4.0 * ray) * middle;
    ray = clamp(ray, 0.0, 1.0);

    float alpha = RAYS[i].a * ray;
    vec3 color = RAYS[i].rgb * alpha;
    light = mix(light + (1.0 - cover) * color, light + color, BLOOM);
    cover = mix(cover + (1.0 - cover) * alpha, cover + alpha, BLOOM);
  }
  light = mix(light, light + cover * BLOOM_COLOR, BLOOM);

  vec3 color = clamp(light + (1.0 - cover) * u_ground, 0.0, 1.0);
  color += 1.0 / 256.0 * (fract(sin(dot(0.014 * gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453123) - 0.5);
  fragColor = vec4(color, 1.0);
}
`

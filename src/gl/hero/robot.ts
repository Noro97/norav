/**
 * The hero's robot, drawn by distance: its face is a squircle like the ones behind it, with the same
 * light running round the rim. Our own code.
 */
export const ROBOT = `#version 300 es
precision highp float;

const float TAU = 6.28318530718;
const vec3 HEAD = vec3(0.0, 0.22, 0.0);
const vec3 PIVOT = vec3(0.0, -0.30, -0.06);
const float FAR = 6.0;
const int SHELL = 0;
const int DARK = 1;
const int GLASS = 2;
const int RIM = 3;
const int LAMP = 4;

uniform vec2 u_size;
uniform float u_time;
/* The head's turn and nod, the body's turn, and the breath, in radians and units. */
uniform vec4 u_pose;
/* Where the eyes look, how far they are shut, and how much they smile. */
uniform vec4 u_eyes;
uniform vec3 u_ground;
uniform vec3 u_lead;
uniform vec3 u_trail;
uniform vec3 u_hot;
uniform vec3 u_live;
/* What stands behind, and where this box lies in it: its corner and size. */
uniform sampler2D u_behind;
uniform vec4 u_place;

out vec4 fragColor;

mat3 headTurn;
mat3 bodyTurn;

mat3 turned(float yaw, float pitch) {
  float a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch);
  return mat3(a, 0.0, b, 0.0, 1.0, 0.0, -b, 0.0, a) * mat3(1.0, 0.0, 0.0, 0.0, c, -d, 0.0, d, c);
}

float smax(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return max(a, b) + h * h * k * 0.25;
}
float smin(float a, float b, float k) { return -smax(-a, -b, k); }

float skull(vec3 p) {
  p.x *= 1.0 + 0.2 * smoothstep(0.0, -0.45, p.y);
  vec3 q = abs(p) / vec3(0.475, 0.435, 0.46);
  return (pow(dot(q * q * q, vec3(1.0)), 1.0 / 3.0) - 1.0) * 0.42;
}

/* The face's contour: a squircle. */
float face(vec2 p) {
  vec2 q = abs(p - vec2(0.0, 0.005)) / vec2(0.375, 0.262);
  q *= q;
  return (sqrt(sqrt(dot(q, q))) - 1.0) * 0.262;
}

float disc(vec3 p, float radius, float half_, float round_) {
  vec2 d = vec2(length(p.yz) - radius, abs(p.x) - half_) + round_;
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - round_;
}

float rod(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - r;
}

vec3 toHead(vec3 p) { return headTurn * (p - PIVOT) + PIVOT - HEAD; }

float near_;
int what;
void add(float d, int id) { if (d < near_) { near_ = d; what = id; } }

/* The grooves between the shell's parts, which only the normals and the paint need. */
float seam(vec3 h) {
  float back = abs(h.z + 0.07 - 0.10 * h.y);
  float crown = h.z > -0.04 ? abs(abs(h.x) - 0.085 - 0.04 * h.y) : 1.0;
  if (h.y < 0.2) crown = 1.0;
  return min(back, crown);
}

float map(vec3 p, bool fine) {
  near_ = FAR;
  what = SHELL;

  vec3 h = toHead(p);
  float bound = length(h) - 0.72;
  if (bound > 0.1) add(bound, SHELL);
  else {
    float s = skull(h);
    float v = h.z > 0.0 ? face(h.xy) : 1.0;
    float shell = smax(s, -v, 0.03);
    if (fine) shell += 0.010 * (1.0 - smoothstep(0.002, 0.010, seam(h)));
    vec3 e = vec3(abs(h.x) - 0.465, h.y + 0.005, h.z + 0.03);
    float cup = disc(e, 0.15, 0.055, 0.022);
    cup = smax(cup, -disc(e - vec3(0.06, 0.0, 0.0), 0.105, 0.03, 0.008), 0.012);
    add(min(shell, cup), SHELL);
    add(max(s + 0.028, v + 0.014), GLASS);
    add(length(vec2(v + 0.002, s + 0.020)) - 0.010, RIM);
    add(s + 0.055, DARK);
    add(disc(e, 0.165, 0.022, 0.01), DARK);
    add(disc(e - vec3(0.03, 0.0, 0.0), 0.06, 0.02, 0.01), DARK);
    add(length(vec2(length(e.yz) - 0.082, e.x - 0.028)) - 0.008, RIM);
    if (h.x > 0.0) {
      add(rod(h, vec3(0.50, 0.10, -0.06), vec3(0.545, 0.43, -0.13), 0.011), DARK);
      add(length(h - vec3(0.547, 0.445, -0.133)) - 0.024, LAMP);
    }
  }

  vec3 b = bodyTurn * p;
  b.y -= u_pose.w;
  if (b.y < 0.12) {
    float ring = 0.5 + 0.5 * cos(b.y * 118.0);
    float neck = length(b.xz + vec2(0.0, 0.05)) - 0.150 - 0.016 * ring;
    add(max(neck * 0.75, abs(b.y + 0.35) - 0.25), DARK);
    vec3 m = vec3(abs(b.x), b.yz);
    add(rod(m, vec3(0.13, -0.14, 0.06), vec3(0.195, -0.46, 0.10), 0.018), DARK);
    vec3 q = abs(b - vec3(0.0, -0.96, -0.05)) / vec3(0.55, 0.54, 0.36);
    float chest = (pow(dot(q * q * q, vec3(1.0)), 1.0 / 3.0) - 1.0) * 0.36;
    float hole = length(b.xz + vec2(0.0, 0.05)) - 0.215;
    chest = smax(chest, -hole, 0.04);
    if (fine) chest += 0.010 * (1.0 - smoothstep(0.002, 0.010, min(abs(m.x - 0.30 - 0.15 * (b.y + 0.5)), abs(b.y + 0.68))));
    add(chest, SHELL);
    float arm = length(m - vec3(0.55, -0.65, -0.06)) - 0.185;
    if (fine) arm += 0.010 * (1.0 - smoothstep(0.002, 0.010, abs(length(m.yz - vec2(-0.65, -0.06)) - 0.13)));
    add(arm, SHELL);
    add(length(vec2(length(b.xz + vec2(0.0, 0.05)) - 0.225, b.y + 0.445)) - 0.028, DARK);
  }
  return near_;
}

vec3 normalAt(vec3 p) {
  vec2 e = vec2(1.0, -1.0) * 0.0016;
  return normalize(e.xyy * map(p + e.xyy, true) + e.yyx * map(p + e.yyx, true)
    + e.yxy * map(p + e.yxy, true) + e.xxx * map(p + e.xxx, true));
}

float occlusion(vec3 p, vec3 n) {
  float sum = 0.0, weight = 1.0;
  for (int i = 1; i <= 4; i++) {
    float d = 0.035 * float(i * i) * 0.6 + 0.01;
    sum += (d - map(p + n * d, false)) * weight;
    weight *= 0.62;
  }
  return clamp(1.0 - 2.1 * sum, 0.0, 1.0);
}

/* The head's shadow on the body, as a ball would cast it: smooth, and without another march. */
float shadow(vec3 p, vec3 l) {
  const float radius = 0.47;
  vec3 from = p - HEAD;
  float along = -dot(from, l);
  if (along < 0.0) return 1.0;
  float miss = length(from + l * along) - radius;
  return smoothstep(-0.20, 0.16, miss);
}

/* A lamp's soft box, as a direction sees it. */
float box(vec3 d, vec3 to, vec2 size, float soft) {
  vec3 n = normalize(to);
  vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), n));
  vec3 v = cross(n, u);
  float t = dot(d, n);
  if (t <= 0.0) return 0.0;
  vec2 a = abs(vec2(dot(d, u), dot(d, v)) / t);
  vec2 e = smoothstep(size + soft, size - soft, a);
  return e.x * e.y;
}

const vec3 KEY = vec3(-0.62, 0.72, 0.70);
const vec3 SIDE = vec3(1.0, 0.18, 0.30);

vec3 studio(vec3 d, float rough) {
  float soft = 0.05 + rough;
  vec3 c = mix(u_ground * 0.5, vec3(0.055, 0.062, 0.095), smoothstep(-0.6, 1.0, d.y));
  c += vec3(1.0, 0.97, 0.93) * 2.1 * box(d, KEY, vec2(0.42, 0.34), soft);
  c += vec3(0.75, 0.82, 1.0) * 0.85 * box(d, SIDE, vec2(0.16, 0.85), soft);
  c += u_lead * 2.6 * box(d, vec3(-1.0, 0.05, -0.75), vec2(0.45, 1.3), soft + 0.15);
  c += u_lead * 2.2 * box(d, vec3(1.0, 0.25, -0.95), vec2(0.45, 1.3), soft + 0.15);
  return c;
}

/* The light that runs round a squircle's contour, as it does in the grid. */
vec3 running(float angle) {
  float ahead = clamp(0.5 + 0.5 * cos(angle - u_time * 0.8), 0.0, 1.0);
  float lead = pow(ahead, 2.6);
  return u_lead * (0.10 + 1.7 * lead) + u_trail * 0.5 * pow(1.0 - ahead, 2.6) + u_hot * 1.6 * lead * lead * lead;
}

float eye(vec2 p, float side) {
  vec2 q = p - vec2(side * 0.135, 0.012);
  float open = 1.0 - u_eyes.z;
  vec2 size = vec2(0.043, max(0.079 * open, 0.008));
  float r = min(size.x, size.y);
  float d = length(max(abs(q) - size + r, 0.0)) - r;
  /* A smile is the top half of a ring. */
  vec2 s = q + vec2(0.0, 0.028);
  float arc = s.y > 0.0 ? abs(length(s) - 0.058) - 0.017 : length(vec2(abs(s.x) - 0.058, s.y)) - 0.017;
  return mix(d, arc, u_eyes.w);
}

vec3 shade(vec3 p, vec3 rd, vec2 at) {
  vec3 n = normalAt(p);
  map(p, false);
  int id = what;
  vec3 h = toHead(p);
  float facing = clamp(-dot(n, rd), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, 5.0);
  vec3 r = reflect(rd, n);
  float open = occlusion(p, n);
  /* Where the surface turns away it mirrors what stands behind it. */
  vec2 past = u_place.xy + (at + n.xy * 0.10) * u_place.zw;
  vec3 behind = texture(u_behind, past).rgb;
  behind *= behind;

  if (id == RIM) {
    vec2 f = h.z > 0.2 ? vec2(h.x, h.y * 1.4) : vec2(h.z, h.y);
    return running(atan(f.y, f.x));
  }
  if (id == LAMP) return u_live * (1.1 + 1.5 * facing * (0.75 + 0.25 * sin(u_time * 2.2)));

  if (id == GLASS) {
    vec3 inside = u_ground * 0.35;
    /* The eyes are drawn a little behind the glass, so they shift as the head turns. */
    vec3 d = headTurn * rd;
    vec2 on = h.xy + d.xy / max(-d.z, 0.3) * 0.045 - u_eyes.xy;
    float left = eye(on, -1.0), right = eye(on, 1.0), e = min(left, right);
    float pixel = 2.0 / u_size.y;
    float lit = smoothstep(pixel, -pixel, e);
    vec2 cell = fract(on * 62.0) - 0.5;
    float dots = mix(1.0, smoothstep(0.62, 0.30, length(cell)), 0.28);
    vec3 light = mix(u_hot, vec3(1.0), 0.25);
    inside += light * lit * dots * 1.9;
    inside += mix(u_hot, u_lead, 0.55) * (0.20 * exp(-max(e, 0.0) * 30.0) + 0.016 * (exp(-max(left, 0.0) * 9.0) + exp(-max(right, 0.0) * 9.0))) * (1.0 - lit);
    float mirror = 0.045 + 0.955 * fresnel;
    vec3 c = inside + studio(r, 0.02) * mirror * mix(0.5, 1.0, open);
    return c + behind * fresnel * 0.5;
  }

  vec3 key = normalize(KEY);
  float direct = clamp(dot(n, key), 0.0, 1.0);
  if (length(h) > 0.75) direct *= shadow(p, key);
  float sky = 0.5 + 0.5 * n.y;
  vec3 back = u_lead * (pow(clamp(dot(n, normalize(vec3(-1.0, 0.05, -0.55))), 0.0, 1.0), 2.0) * 2.3
    + pow(clamp(dot(n, normalize(vec3(1.0, 0.25, -0.7))), 0.0, 1.0), 2.6) * 1.7);
  vec3 side = vec3(0.6, 0.7, 1.0) * pow(clamp(dot(n, normalize(SIDE)), 0.0, 1.0), 1.5) * 0.34;

  bool isShell = id == SHELL;
  vec3 paint = isShell ? u_hot * 0.74 : vec3(0.020, 0.023, 0.034);
  if (isShell && length(h) < 0.75 && abs(h.x) < 0.44) paint *= mix(0.16, 1.0, smoothstep(0.002, 0.007, seam(h)));
  vec3 light = vec3(1.0, 0.96, 0.91) * 2.1 * direct * direct + mix(vec3(0.012, 0.013, 0.024), vec3(0.085, 0.10, 0.165), sky * sky) * open
    + (back + side) * mix(0.35, 1.0, open);
  /* The rim's own light on the shell beside it. */
  if (isShell && h.z > 0.1) light += running(atan(h.y * 1.4, h.x)) * 0.55 * exp(-max(face(h.xy), 0.0) * 30.0);
  float mirror = isShell ? 0.04 + 0.6 * fresnel : 0.10 + 0.6 * fresnel;
  vec3 c = paint * light + studio(r, isShell ? 0.16 : 0.22) * mirror * open + behind * fresnel * open * 0.9;
  /* Below the neck it stands in the dark the ribbon crosses. */
  return c * smoothstep(-1.05, -0.36, p.y);
}

void main() {
  headTurn = turned(u_pose.x, u_pose.y);
  bodyTurn = turned(u_pose.z, 0.0);
  vec2 at = gl_FragCoord.xy / u_size;
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_size) / u_size.y;
  vec3 ro = vec3(0.0, 0.04, FAR);
  vec3 rd = normalize(vec3(uv - vec2(0.0, 0.04), -FAR));
  float pixel = 1.4 / u_size.y;

  float t = FAR - 0.75, end = FAR + 0.75;
  float closest = 1e3, tClosest = t;
  bool hit = false;
  for (int i = 0; i < 64; i++) {
    float d = map(ro + rd * t, false);
    if (d < closest) { closest = d; tClosest = t; }
    if (d < 0.0006) { hit = true; break; }
    t += d * 0.92;
    if (t > end) break;
  }
  float cover = hit ? 1.0 : clamp(1.0 - closest / pixel, 0.0, 1.0);
  if (cover == 0.0) { fragColor = vec4(0.0); return; }
  vec3 c = shade(ro + rd * (hit ? t : tClosest), rd, at);
  c = 1.0 - exp(-1.25 * c);
  c = pow(c, vec3(1.0 / 2.2));
  fragColor = vec4(c * cover, cover);
}`

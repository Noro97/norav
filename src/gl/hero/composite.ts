/**
 * The grid and the robot on the page's ground. The grid is dimmed under the words, which keep 4.5:1 on
 * its brightest line, and everything fades into the ground at the bottom, under the ribbon.
 */
export const COMPOSITE = `#version 300 es
precision highp float;

uniform vec2 u_size;
uniform vec3 u_ground;
/* The grid's light under the words, and where across the box it grows to full. */
uniform vec3 u_dim;
uniform sampler2D u_behind;
uniform sampler2D u_robot;
/* The robot's box: its lower left corner and its size. No size, no robot. */
uniform vec4 u_place;

out vec4 fragColor;

void main() {
  vec2 at = gl_FragCoord.xy / u_size;
  float light = mix(u_dim.x, 1.0, clamp((at.x - u_dim.y) / (u_dim.z - u_dim.y), 0.0, 1.0));
  light *= clamp(at.y / 0.35, 0.0, 1.0);
  vec3 color = mix(u_ground, texture(u_behind, at).rgb, light);

  if (u_place.z > 0.0) {
    vec2 on = (at - u_place.xy) / u_place.zw;
    if (on == clamp(on, 0.0, 1.0)) {
      vec4 robot = texture(u_robot, on) * clamp(on.y / 0.22, 0.0, 1.0);
      color = robot.rgb + color * (1.0 - robot.a);
    }
  }
  fragColor = vec4(color, 1.0);
}`

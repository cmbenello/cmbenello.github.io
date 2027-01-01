/* What the page needs from a background of drawings, and what the drawings have in common. */

export type View = {
  /** css px, and how many of the screen's own are in each */
  w: number;
  h: number;
  dpr: number;
  /** seconds */
  t: number;
  /** 1 = the dark theme, 0 = the light one */
  night: number;
  /** the same for the page behind it, which changes at once */
  behind: number;
};

export type Scene = {
  /** Fetches its drawings. */
  load: () => Promise<void>;
  /** Lays it out on a frame of this size, px. */
  fit: (w: number, h: number) => void;
  /** Its page has come into view. */
  arrive: () => void;
  /** Moves everything on by so many seconds. */
  step: (view: View, dt: number) => void;
  draw: (view: View) => void;
};

export const COMMON = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform vec2 uSize;
uniform float uDpr, uTime;
vec4 put(vec2 at) {
  return vec4(at / uSize * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
`;

/** colour of the page by theme: [day, night] */
export const PAPER = [[246, 231, 198], [30, 33, 40]] as const;
/** A colour between that of the one theme and the other, 0..1. */
export const colorAt = ([day, night]: readonly (readonly number[])[], k: number) => day.map((c, i) => lerp(c, night[i], k) / 255);

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
export const between = (a: number, b: number) => lerp(a, b, Math.random());
export const smoothstep = (a: number, b: number, v: number) => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

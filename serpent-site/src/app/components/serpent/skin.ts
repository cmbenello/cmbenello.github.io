/*
  Draws it, seen from above: a smooth round body, softly lit from one side,
  with a hint of scales, and a head that goes from a snake's to a dragon's.
  What lies under the surface, or behind something, is out of sight.
*/

import { ornaments, type Figure } from "./figure";
import { newProgram, layout, type GL, type Program, type View } from "./gl";
import type { Theme } from "./theme";

/** how strong its ink is, 0..1 */
const STRENGTH = 0.62;

/** numbers per cross-section */
export const RING = 14;
/** which of them is which */
export const X = 0, Y = 1, LIFT = 2, WIDE = 3, TX = 4, TY = 5, SLOPE = 6, ALONG = 7,
  REACH = 8, FLARE = 9, SEEN = 10, SHEET = 11, SOFT = 12, SHADE = 13;

const PARTS = (end: "A" | "B") =>
  [[`aSpot${end}`, 4], [`aWay${end}`, 4], [`aShow${end}`, 4], [`aHide${end}`, 2]] as const;

const VERTEX = `
in vec4 aSpotA, aSpotB; // middle, px above the surface, half its width
in vec4 aWayA, aWayB;   // direction, slope, px from the snout
in vec4 aShowA, aShowB; // half the ribbon's width, how fast it widens, how visible it is, how solid the surface is
in vec2 aHideA, aHideB; // how softly it goes under, its shadow
uniform float uShadow;
out vec4 vSpot, vWay, vShow;
out vec2 vHide;
out vec2 vAt;
out float vSide;

void main() {
  bool far = gl_VertexID % 2 == 1;
  vSpot = far ? aSpotB : aSpotA;
  vWay = far ? aWayB : aWayA;
  vShow = far ? aShowB : aShowA;
  vHide = far ? aHideB : aHideA;
  float side = gl_VertexID < 2 ? -1. : 1.;
  vec2 across = vec2(-vWay.y, vWay.x);
  if (uShadow > .5) {
    // it falls away from the light, wider and fainter the higher the body is
    float high = max(vSpot.z, 0.);
    vSide = side;
    vAt = vSpot.xy + vec2(.42, .5) * high + across * side * (vSpot.w * 1.2 + 2. + high * .16);
  } else {
    vSide = side * vShow.x;
    vAt = vSpot.xy + across * vSide;
  }
  gl_Position = place(vAt);
}`;

const FRAGMENT = `
in vec4 vSpot, vWay, vShow;
in vec2 vHide, vAt;
in float vSide;
uniform sampler2D uVeil; // how solid what is here is, and the mist
uniform vec3 uInk, uPaper;
uniform float uShadow, uR, uGrown;
uniform vec2 uHas;       // horns, whiskers
out vec4 ink;

const vec3 LIGHT = vec3(-.52, -.6, .61);
// scales round the body, and the length of each for its width
const float SPAN = 6.2831853 / 14., STRETCH = 1.5;

float hash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y);
}

// rows of scales, each row half a scale round from the last; the round edges
// point toward the tail. Gives how much line there is, and how far down its
// scale this is.
vec2 scales(float turn, float along, float r, float face) {
  float tall = SPAN * r * STRETCH;
  float row = floor(along / tall);
  vec2 q = vec2(2. * (fract(turn / SPAN + .5 * mod(row, 2.)) - .5), (along / tall - row) / .97);
  float l = max(length(q), 1e-3);
  vec2 slope = q / l * vec2(2. / (SPAN * r * max(face, .28)), 1. / (.97 * tall));
  float off = abs(l - 1.) / length(slope);
  float tip = smoothstep(.4, 1.1, q.y);
  float line = clamp(.5 + (.42 * mix(.6, 1.3, tip) - off) * uDpr, 0., 1.);
  return vec2(line * tip, l < 1. ? q.y : 0.);
}

float bump(float d, float wide) { return exp(-d * d / (wide * wide)); }

// where the bones show under the skin; p is in half-widths of the body, from
// the snout back and out from the middle
float relief(vec2 p) {
  float g = uGrown, y = abs(p.y);
  // brows, from the nostrils back over the eyes
  float back = mix(2.5, 3.1, g);
  float t = clamp((p.x - .35) / (back - .35), 0., 1.);
  float brow = mix(mix(.24, .3, g), mix(.62, .7, g), pow(t, 1.2));
  float h = mix(.1, .2, g) * bump(y - brow, .17) * smoothstep(.2, .8, p.x) * smoothstep(back + .5, back - .5, p.x);
  // the cheeks behind them
  h += mix(.08, .13, g) * bump(length((p - vec2(mix(2.3, 3.3, g), sign(p.y) * .78)) * vec2(.8, 1.)), .42);
  return h * smoothstep(5.5, 3., p.x);
}

// distance to a curve through a, bent toward b, to c, and how far along it that is
vec2 curve(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 best = vec2(1e3, 0.);
  vec2 last = a;
  for (int i = 1; i <= 9; i++) {
    float t = float(i) / 9.;
    vec2 here = mix(mix(a, b, t), mix(b, c, t), t);
    vec2 way = here - last;
    float k = clamp(dot(p - last, way) / dot(way, way), 0., 1.);
    float d = distance(p, last + way * k);
    if (d < best.x) best = vec2(d, t - (1. - k) / 9.);
    last = here;
  }
  return best;
}

float shownAt(float above) {
  // what is under the surface shows only where the surface has thinned out
  float up = smoothstep(0., vHide.x, above);
  vec4 veil = texture(uVeil, vec2(vAt.x, uSize.y - vAt.y) / uSize);
  float solid = max(vShow.w, veil.r);
  return mix(1. - solid, 1., up) * vShow.z * (1. - veil.g);
}

float tone(vec3 n) {
  float facing = dot(n, LIGHT);
  return mix(1. - smoothstep(-.1, 1.2, facing), smoothstep(-.7, 1., facing), uNight);
}

vec4 over(vec4 top, vec4 below) { return top + below * (1. - top.a); }
vec4 stain(float a) {
  const float FILL = .94;
  return vec4(uPaper * FILL * (1. - a) + uInk * a, FILL * (1. - a) + a);
}

void main() {
  float r = vSpot.w;
  if (uShadow > .5) {
    float high = max(vSpot.z, 0.);
    float dark = pow(max(1. - vSide * vSide, 0.), 1.4) * smoothstep(-.7, .9, vSpot.z / max(r, 1.)) * vHide.y / (1. + high / 120.);
    ink = mix(vec4(uInk, 1.) * dark * .1, vec4(uPaper, 1.) * dark * .78, uNight);
    return;
  }
  vec2 t = normalize(vWay.xy), n = vec2(-t.y, t.x);
  vec2 p = vec2(vWay.w, vSide) / uR;
  float grain = (noise(vAt * .55) + noise(vAt * 1.3) - 1.) * 7. * vShow.w;
  float head = smoothstep(5.5, 3., p.x);
  ink = vec4(0.);

  // the body
  float q = vSide / max(r, .01);
  float rim = (r - abs(vSide)) / sqrt(1. + vShow.y * vShow.y); // px in from its outline
  float cover = clamp(rim * uDpr + .5, 0., 1.);
  if (cover > 0.) {
    q = clamp(q, -.999, .999);
    float s = sqrt(1. - q * q), flat_ = mix(1., .78, head);
    vec3 nl = vec3(flat_ * vShow.y - vWay.z * s, flat_ * q, s);
    if (head > 0.) {
      const float E = .04;
      vec2 g = vec2(relief(p + vec2(E, 0.)) - relief(p - vec2(E, 0.)), relief(p + vec2(0., E)) - relief(p - vec2(0., E))) / (2. * E);
      nl += vec3(g.x, -g.y, 0.) * s;
    }
    nl = normalize(nl);
    vec3 nw = vec3(t * nl.x + n * nl.y, nl.z);
    float lit = tone(nw);
    vec2 scale = scales(asin(q), vWay.w, max(r, uR * .5), s) * smoothstep(1.5, 4.5, p.x);
    float edge = clamp(1.4 - rim, 0., 1.);
    float a = max(scale.x * lit * .46, edge * (.2 + .5 * lit));
    a = max(a, lit * .34 * (.76 + .4 * scale.y));

    if (head > 0.) {
      // eyes and nostrils
      vec2 e = vec2(p.x, abs(p.y)) - mix(vec2(1.32, .57), vec2(2.05, .55), uGrown);
      float tilt = mix(.3, .42, uGrown);
      e = vec2(e.x * cos(tilt) + e.y * sin(tilt), e.y * cos(tilt) - e.x * sin(tilt)) / vec2(.27, .1);
      float eye = smoothstep(1.25, .75, length(e));
      vec2 o = (vec2(p.x, abs(p.y)) - mix(vec2(.36, .24), vec2(.42, .3), uGrown)) / vec2(.12, .065);
      eye = max(eye, .7 * smoothstep(1.3, .7, length(o)));
      a = mix(a, mix(.95, .02, uNight), eye);
    }
    float shown = shownAt(vSpot.z + r * flat_ * s + grain);
    ink = stain(a * ${STRENGTH}) * cover * shown;
  }

  // horns, swept back from behind the brows
  if (uHas.x > 0. && p.x > 1.5 && p.x < 9.) {
    vec2 m = vec2(p.x, abs(p.y));
    float g = uHas.x;
    vec2 a = vec2(mix(2.35, 2.75, uGrown), .5), b = a + vec2(1.5, .75) * g, c = a + vec2(3.9, .8) * g;
    vec2 d = curve(m, a, b, c);
    float wide = mix(.2, .03, pow(d.y, .8)) * mix(.75, 1., g);
    float off = (wide - d.x) * uR;
    float cover = clamp(off * uDpr + .5, 0., 1.);
    if (cover > 0.) {
      float edge = clamp(1.3 - off, 0., 1.);
      float a = mix(.3 + .4 * edge, .42 + .3 * edge, uNight);
      // they grow out of the brows
      ink = over(stain(a * ${STRENGTH}) * cover * smoothstep(0., .16, d.y) * shownAt(vSpot.z + uR * 1.1 + grain), ink);
    }
  }

  // whiskers, trailing from the snout
  if (uHas.y > 0. && p.x > .4 && p.x < 11.) {
    float hand = sign(p.y), x = p.x - .5, len = 9. * uHas.y;
    float k = clamp(x / len, 0., 1.);
    float sway = sin(x * .95 - uTime * 2.1 + hand * .8) * .3 * k + sin(x * .5 - uTime * 1.3 + hand) * .3 * k;
    float home = .5 + 1.5 * (1. - exp(-x / 1.5)) - .35 * k + sway;
    float slant = 1. / sqrt(1. + pow(exp(-x / 1.5), 2.));
    float off = abs(abs(p.y) - home) * slant * uR;
    float wide = max(mix(.06, .02, k) * uR, .3);
    float cover = clamp((wide - off) * uDpr + .5, 0., 1.) * smoothstep(0., .1, x) * smoothstep(1., .85, k);
    if (cover > 0.) ink = over(vec4(uInk, 1.) * .5 * ${STRENGTH} * cover * shownAt(vSpot.z + uR * .3 + grain), ink);
  }
  if (ink.a < .003) discard;
}`;

export class Skin {
  private readonly program: Program;
  private readonly shape: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private data = new Float32Array(0);
  private order: number[] = [];

  constructor(private readonly gl: GL) {
    this.program = newProgram(gl, VERTEX, FRAGMENT);
    this.shape = gl.createVertexArray()!;
    this.buffer = gl.createBuffer()!;
    gl.bindVertexArray(this.shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    layout(gl, this.program, [...PARTS("A"), ...PARTS("B")], true);
    gl.bindVertexArray(null);
  }

  /** @param rings cross-sections from the snout back, RING numbers each */
  draw(view: View, rings: Float32Array, count: number, figure: Figure, theme: Theme) {
    const { gl, order } = this;
    // from the lowest part to the highest, for where it passes over itself
    order.length = 0;
    let shade = 0;
    for (let i = 0; i + 1 < count; i++) {
      const a = i * RING;
      const b = a + RING;
      const lift = Math.max(rings[a + LIFT], rings[b + LIFT]) + figure.radius * 1.6;
      if (lift <= 0 && rings[a + SHEET] > 0.99) continue;
      if (Math.max(rings[a + SEEN], rings[b + SEEN]) < 0.004) continue;
      shade = Math.max(shade, rings[a + SHADE]);
      order.push(i);
    }
    if (order.length === 0) return;
    order.sort((a, b) => rings[a * RING + LIFT] - rings[b * RING + LIFT]);
    const most = order.length * RING * 2;
    if (this.data.length < most) this.data = new Float32Array(most + RING * 64);
    order.forEach((i, k) => {
      this.data.set(rings.subarray(i * RING, (i + 2) * RING), k * RING * 2);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, most), gl.DYNAMIC_DRAW);
    const of = (c: readonly number[]) => c.map((v) => v / 255);
    gl.bindVertexArray(this.shape);
    for (const shadow of shade > 0.01 ? [1, 0] : [0]) {
      this.program.use(view, {
        uShadow: shadow,
        uInk: of(theme.ink),
        uPaper: of(theme.paper),
        uR: figure.radius,
        uGrown: figure.grown,
        uHas: ornaments(figure.grown),
      });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, order.length);
    }
  }
}

/*
  The third page: peaks that slowly fly past, lines of wind above them and
  mist between them. The nearest ridges stand in front of the serpent; the
  wind, the mist and the birds give way to it.
*/

import {
  ALL_MOUNTAIN_LAYERS,
  BIRD_FLOCKS,
  DASH_STRIPS,
  DASH_STRIP_MOTION,
  FLY_PARAMS,
  MIST_BANDS,
  MIST_BAND_WIDTH,
  MIST_VERTICAL_SHIFT,
  MOUNTAIN_CONTAINER_HEIGHT,
  SKY_REGION_HEIGHT,
} from "../MountainBackground";
import { newProgram, layout, type GL, type Program, type View } from "./gl";
import type { PlateSource, Print } from "./plates";
import { clamp, lerp, smoothstep } from "./math";

export const PEAK_PLATES: readonly PlateSource[] = [1, 2, 3, 4].map((n) => ({
  src: `/moutains/mountain${n}.webp`,
  peak: true,
}));

/** ink by theme: [night, day] */
const LINE = [0.55, 0.72] as const;
const HAZE = [0.22, 0.24] as const;
const LINE_BOOST = [1.1, 1.4] as const;
const HAZE_BOOST = [1.6, 1.5] as const;
const WIND_BOOST = [1, 0.55] as const;
export const peakInk = (night: number) => [
  lerp(192, 230, night) / 255,
  lerp(42, 225, night) / 255,
  lerp(50, 216, night) / 255,
];

/** how much of its flight a peak has behind it when it starts to go */
const GONE = 0.89;

const fract = (v: number) => v - Math.floor(v);

/** A value moving through stops of [when, value], as a CSS animation does. */
const through = (stops: readonly (readonly [number, number])[], at: number) => {
  let i = 0;
  while (i < stops.length - 2 && at > stops[i + 1][0]) i++;
  const [t0, v0] = stops[i];
  const [t1, v1] = stops[i + 1];
  return lerp(v0, v1, clamp((at - t0) / (t1 - t0), 0, 1));
};
/** there and back again, 0..1..0 */
const toAndFro = (at: number) => {
  const f = fract(at / 2) * 2;
  return f < 1 ? f : 2 - f;
};
const ease = (t: number) => smoothstep(0, 1, t);

const LINES_VERTEX = `
in vec4 aEnds;    // start, end
in vec4 aStroke;  // bend, thickness, alpha, give
out vec2 vAlong;  // px along it and across it
flat out vec3 vStroke; // length, thickness, alpha
const float STEPS = 20.;

vec2 on(float t) {
  vec2 mid = (aEnds.xy + aEnds.zw) * .5 + vec2(0., aStroke.x);
  vec2 home = mix(mix(aEnds.xy, mid, t), mix(mid, aEnds.zw, t), t) + vec2(0., uScene.x);
  // a line bends as a whole, in one sweep
  vec2 pull = airSmooth(home).xy * aStroke.w;
  return home - pull * (26. / (26. + length(pull)));
}

void main() {
  float t = float(gl_VertexID / 2) / STEPS;
  float side = float(gl_VertexID % 2) * 2. - 1.;
  float len = max(distance(aEnds.xy, aEnds.zw), 1.);
  float half_ = aStroke.y * .5;
  float over = (half_ + 1.) / len;
  t = mix(-over, 1. + over, t);
  vec2 here = on(t);
  vec2 along = normalize(on(t + .02) - on(t - .02));
  vec2 at = here + vec2(-along.y, along.x) * side * (half_ + 1.);
  vAlong = vec2((t - .5) * len, side * (half_ + 1.));
  vStroke = vec3(len, aStroke.y, aStroke.z * feather((aEnds.y + aEnds.w) * .5));
  gl_Position = place(at);
}`;
const LINES = `
in vec2 vAlong;
flat in vec3 vStroke;
uniform vec3 uInk;
out vec4 ink;
void main() {
  float r = vStroke.y * .5;
  float d = length(vec2(max(abs(vAlong.x) - vStroke.x * .5 + r, 0.), vAlong.y)) - r;
  float a = clamp(.5 - d * uDpr, 0., 1.) * vStroke.z;
  ink = vec4(uInk * a, a);
}`;
const LINE_PARTS = [["aEnds", 4], ["aStroke", 4]] as const;

/** how far mist can be blown, px */
const BLOWN = 56;
const MIST_VERTEX = `
in vec2 aCorner;
uniform vec4 uBox; // x, y, w, h
out vec2 vAt;
void main() {
  vec2 p = uBox.xy + aCorner * uBox.zw + (aCorner * 2. - 1.) * vec2(0., ${BLOWN.toFixed(1)});
  vAt = p + vec2(0., uScene.x);
  gl_Position = place(vAt);
}`;
const MIST = `
in vec2 vAt;
uniform vec4 uBox;
uniform vec3 uInk;
uniform float uHaze, uHiding, uShift;
out vec4 ink;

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

void main() {
  vec4 wind = airSmooth(vAt);
  vec2 blown = wind.xy * 1.2;
  blown *= ${BLOWN.toFixed(1)} / (${BLOWN.toFixed(1)} + length(blown));
  vec2 p = vAt + blown - vec2(0., uScene.x);
  vec2 uv = (p - uBox.xy) / uBox.zw;
  float across = smoothstep(0., .35, uv.x) * smoothstep(1., .65, uv.x);
  float down = clamp(uv.y / .3, 0., 1.) * clamp((1. - uv.y) / .3, 0., 1.);
  // wisps, faint until something stirs them
  vec2 q = (p + vec2(uShift, 0.)) * vec2(.011, .026);
  float wisps = noise(q + uTime * .03) * .6 + noise(q * 2.3 - uTime * .05) * .4;
  float stir = 1. - exp(-(dot(wind.xy, wind.xy) / 260. + dot(wind.zw, wind.zw) / 1800.));
  float thick = across * down * mix(1., wisps * 2., mix(.35, .95, stir)) * (1. + stir * .8);
  float a = thick * uHaze * feather(p.y);
  if (uHiding > .5) { ink = vec4(0., clamp(thick * .42, 0., .55) * uScene.y, 0., 0.); return; }
  ink = vec4(uInk * a, a);
}`;

export class Mountains {
  readonly prints: Print[] = [];
  /** nothing but wind and birds above this, px */
  top = 0;

  /** which of the prints are peaks near enough to go round */
  get near() {
    const { w, prints } = this;
    return prints.flatMap((p, i) => {
      const { x, a } = this.core(p);
      return p.hide > 0.9 && a > 50 && x > w * 0.05 && x < w * 0.95 ? [i] : [];
    });
  }

  /** Seconds until a peak has flown by. */
  lasts(i: number, t: number) {
    const { duration, delay } = FLY_PARAMS[i];
    return Math.max(0, GONE - fract((t - delay) / duration)) * duration;
  }

  /** The upper part of a peak: its middle, and half its width and height, px. */
  core(p: Print) {
    const top = p.y - p.halfH;
    const foot = Math.min(p.y + p.halfH * 0.3, this.h - 40);
    return { x: p.x, y: (top + foot) / 2, a: Math.abs(p.halfW) * 0.4, b: (foot - top) / 2 };
  }

  private w = 1;
  private h = 1;
  private readonly lines: Program;
  private readonly mist: Program;
  private readonly shape: WebGLVertexArrayObject;
  private readonly quad: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private data = new Float32Array(0);
  private count = 0;

  constructor(
    private readonly gl: GL,
    /** where the peak plates start in the stack */
    private readonly first: number,
  ) {
    this.lines = newProgram(gl, LINES_VERTEX, LINES);
    this.mist = newProgram(gl, MIST_VERTEX, MIST);
    this.shape = gl.createVertexArray()!;
    this.buffer = gl.createBuffer()!;
    gl.bindVertexArray(this.shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    layout(gl, this.lines, LINE_PARTS, true);
    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    layout(gl, this.mist, [["aCorner", 2]]);
    gl.bindVertexArray(null);
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.top = h * (1 - MOUNTAIN_CONTAINER_HEIGHT);
    const most = DASH_STRIPS.reduce((n, strip) => n + strip.segments.length, 0) + 40;
    this.data = new Float32Array(most * 8);
  }

  /** @param t seconds; stands still as composed when `still` */
  step(t: number, night: number, still: boolean) {
    const { w, h, top, prints } = this;
    const mix = (by: readonly [number, number]) => lerp(by[1], by[0], night);
    const tall = h * MOUNTAIN_CONTAINER_HEIGHT;

    prints.length = 0;
    ALL_MOUNTAIN_LAYERS.forEach((layer, i) => {
      const fly = FLY_PARAMS[i];
      const p = still ? 0.6 : fract((t - fly.delay) / fly.duration);
      const scale = through([[0, 0.15], [0.3, 0.38], [0.6, 1], [1, fly.endScale]], p);
      const shown = through([[0, 0], [0.15, 0.85], [0.6, 1], [0.82, 1], [1, 0]], p);
      const boxW = (layer.width / 100) * w;
      const boxH = Math.min(boxW / layer.aspect, tall);
      const mist = layer.tone === "mist";
      const haze = mist ? 1 - clamp((layer.bottom - 24) / 90, 0, 1) * 0.3 : 1;
      const base = clamp(layer.opacity * haze * (mist ? mix(HAZE_BOOST) : mix(LINE_BOOST)), 0, 1);
      const foot =
        top +
        tall * (1 - (layer.bottom - (mist ? MIST_VERTICAL_SHIFT : 0)) / 100) +
        boxH * through([[0, -0.35], [0.3, -0.252], [0.6, 0], [1, 0.7]], p);
      const halfH = (boxH * scale) / 2;
      // near ridges stand in front of the serpent, until they fade out
      const near = mist ? 0 : smoothstep(0.7, 1, scale) * smoothstep(0, 0.6, shown);
      prints.push({
        plate: this.first + Number(layer.src.match(/(\d)\.webp/)![1]) - 1,
        x: (layer.left / 100) * w + boxW * fly.dirX * through([[0, -0.9], [0.3, -0.648], [0.6, 0], [1, 1.5]], p),
        y: foot - halfH,
        halfW: Math.min(boxW, boxH * layer.aspect) * (scale / 2) * (layer.flip ? -1 : 1),
        halfH,
        tilt: 0,
        line: base * shown * mix(mist ? HAZE : LINE),
        wash: 0,
        give: 0,
        hide: near,
      });
    });

    const { data } = this;
    let k = 0;
    const line = (
      x0: number, y0: number, x1: number, y1: number,
      bend: number, thick: number, alpha: number, give: number,
    ) => {
      if (k + 8 > data.length) return;
      data[k] = x0;
      data[k + 1] = y0;
      data[k + 2] = x1;
      data[k + 3] = y1;
      data[k + 4] = bend;
      data[k + 5] = thick;
      data[k + 6] = alpha;
      data[k + 7] = give;
      k += 8;
    };
    const wind = mix(LINE) * mix(WIND_BOOST);
    DASH_STRIPS.forEach((strip, i) => {
      const { direction, amplitude, duration, delay } = DASH_STRIP_MOTION[i];
      const shift = still ? 0 : lerp(-1, 1, toAndFro((t - delay) / duration)) * amplitude * direction;
      const y = h * (1 - strip.bottom / 100) - strip.thickness / 2;
      for (const { left, width, opacity } of strip.segments) {
        const x = (left / 100) * w + shift;
        line(x, y, x + (width / 100) * w, y, 0, strip.thickness, wind * opacity, 1);
      }
    });
    if (!still) {
      for (const flock of BIRD_FLOCKS) {
        const p = fract((t - flock.delay) / flock.cycle);
        const shown = through([[0, 0], [0.02, 1], [0.33, 1], [0.36, 0], [1, 0]], p);
        if (shown === 0) continue;
        const x0 =
          (parseFloat(flock.startLeft) / 100) * w +
          (parseFloat(flock.distance) / 100) * (w + 66) * Math.min(1, p / 0.36);
        const y0 = (flock.top / 100) * (SKY_REGION_HEIGHT / 100) * h;
        for (const bird of flock.birds) {
          const bob = lerp(-1.4, 1.4, ease(toAndFro((t - bird.bobDelay) / 5.6)));
          const s = bird.scale;
          const x = x0 + bird.x;
          const y = y0 + bird.y + bob;
          const alpha = mix(LINE) * 0.45 * shown;
          line(x + 0.8 * s, y + 4.4 * s, x + 5 * s, y + 3.6 * s, -2.4 * s, 0.9, alpha, 1.6);
          line(x + 5 * s, y + 3.6 * s, x + 9.2 * s, y + 4.4 * s, -2.4 * s, 0.9, alpha, 1.6);
        }
      }
    }
    this.count = k / 8;
  }

  drawLines(view: View, scene: readonly number[]) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.count * 8), gl.DYNAMIC_DRAW);
    this.lines.use(view, { uScene: scene, uInk: peakInk(view.night) });
    gl.bindVertexArray(this.shape);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 42, this.count);
  }

  /** @param hiding marks how much the mist hides instead */
  drawMist(view: View, scene: readonly number[], t: number, still: boolean, hiding = false) {
    const { gl, w, h, top } = this;
    const tall = h * MOUNTAIN_CONTAINER_HEIGHT;
    const mix = (by: readonly [number, number]) => lerp(by[1], by[0], view.night);
    gl.bindVertexArray(this.quad);
    MIST_BANDS.forEach((band, i) => {
      const width = (MIST_BAND_WIDTH / 100) * w;
      const drift = still ? 0 : lerp(-1, 1, ease(toAndFro((t - band.driftDelay) / band.driftDuration)));
      const breath = still ? 1 : lerp(0.7, 1, ease(toAndFro((t - band.breatheDelay) / band.breatheDuration)));
      const shift = (drift * band.shift * width) / 100;
      this.mist.use(view, {
        uScene: scene,
        uBox: [
          (w - width) / 2 + shift,
          top + tall * (1 - (band.bottom + band.height) / 100),
          width,
          (tall * band.height) / 100,
        ],
        uInk: peakInk(view.night),
        uHaze: clamp(band.opacity * mix(HAZE_BOOST), 0, 1) * breath * mix(HAZE),
        uShift: i * 731 - shift,
        uHiding: hiding ? 1 : 0,
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
  }
}

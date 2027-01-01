/*
  The third page's mountains: a range of drawn peaks that the reader glides
  through. The near ones hide those behind them, and go by faster. Mist flows
  between the rows, light comes and goes over the slopes, and the wind carries
  lines across the sky.
*/

import { BIRD_FLOCKS, DASH_STRIPS, SKY_REGION_HEIGHT } from "../MountainBackground";
import { build, type GL, type Program } from "../drawing";
import { Plates } from "./plates";
import { COMMON, PAPER, clamp, colorAt, lerp, smoothstep, type Scene, type View } from "./scene";

const PEAKS = [1, 2, 3, 4].map((n) => ({ src: `/moutains/mountain${n}.webp` }));

/** colour by theme: [day, night] */
const INK = [[192, 42, 50], [230, 225, 216]] as const;
/** and how strong the peaks, the lines in the sky and the birds are */
const PEAK = [0.78, 0.62] as const;
const LINE = [0.5, 0.74] as const;
const BIRD = [0.36, 0.3] as const;

// The range is set out in rows. One row away, one unit of it is UNIT px wide on
// a frame of 1400 x 900 px, and things get smaller with distance from there.
const UNIT = 2150;
/** rows per second */
const SPEED = 0.19;
/** how many times faster when the page comes into view, and how soon that is spent, s */
const RUSH = 6;
const SPENT = 0.9;
/** rows away at which a peak has gone by, at which it starts to, and at which it turns up */
const GONE = 2.6;
const GOING = 3.9;
const FAR = 15;
/** units between two peaks of a row */
const GAP = 0.7;
/** how tall they are, and how high above their feet the reader is, units */
const TALL = 0.5;
const ABOVE = 0.74;
/** where the horizon is, as a share of the frame's height, and how much lower on a phone, where the peaks would be too big */
const HORIZON = 0.47;
const LOWER = 0.16;
/** the skyline behind it all: peaks per frame width, and how tall they are, px */
const SKYLINE = 11;
const SKYLINE_TALL = 74;
/** rows between two banks of mist, and how much of the ink is in it */
const BANKS = 2;
const MIST = 0.07;

/** px per second the lines go at, and how far past the edge they come round again, as a share of the frame's width */
const WIND = [20, 62] as const;
const ROUND = 1.16;

const fract = (v: number) => v - Math.floor(v);
/** a number for each thing, 0..1, always the same */
const own = (a: number, b: number, c: number) => fract(Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453);

const PEAKS_VERTEX = `
in vec2 aCorner;
in vec4 aBox;  // its middle and its size, px; a negative width mirrors it
in vec4 aLook; // which drawing, how strong its lines are, how well it hides what is behind it, px per unit there
in float aRow;
uniform vec3 uMiddle; // of the view, px, and units it has gone to the side
out vec2 vUv, vAt;
flat out vec3 vLook;
void main() {
  vUv = aCorner;
  vLook = aLook.xyz;
  vec2 at = aBox.xy + (aCorner - .5) * aBox.zw;
  vAt = (at - uMiddle.xy) / aLook.w + vec2(uMiddle.z, aRow * 3.7);
  gl_Position = put(at);
}`;
const PEAKS_FRAGMENT = `
in vec2 vUv, vAt;
flat in vec3 vLook;
uniform sampler2DArray uPlates;
uniform vec3 uInk, uPaper;
out vec4 ink;
void main() {
  vec2 it = texture(uPlates, vec3(vUv, vLook.x)).rg;
  float light = smoothstep(.3, .75, noise(vAt * vec2(1.3, 1.7) + vec2(uTime * .11, 0.)));
  float line = it.r * vLook.y * mix(.6, 1.45, light);
  // it is filled with paper, so that nothing shows through it
  float body = it.g * vLook.z * (1. - line);
  ink = vec4(uInk * line + uPaper * body, line + body);
}`;

/** the part of a row that mist covers, from the horizon down, in units */
const MIST_FROM = 0.3;
const MIST_TO = 1.04;
const MIST_VERTEX = `
in vec2 aCorner;
uniform vec4 uBank; // the middle of the view, px, px per unit there, and a number of its own
out vec2 vAt;
void main() {
  vec2 at = vec2(aCorner.x * uSize.x, uBank.y + mix(${MIST_FROM}, ${MIST_TO}, aCorner.y) * uBank.z);
  vAt = (at - uBank.xy) / uBank.z;
  gl_Position = put(at);
}`;
const MIST_FRAGMENT = `
in vec2 vAt;
uniform vec4 uBank;
uniform vec3 uMist;
uniform vec2 uLook; // how thick it is, and units the view has gone to the side
out vec4 ink;
void main() {
  // its edge goes up and down
  float edge = vAt.y + (noise(vec2(vAt.x * 2.3 + uBank.w + uTime * .08, uTime * .06)) - .5) * .22;
  float down = smoothstep(${MIST_FROM}, .66, edge) * (1. - smoothstep(.84, ${MIST_TO}, vAt.y));
  // wisps that go by on the wind and keep changing
  vec2 q = vec2(vAt.x + uLook.y + uTime * .05, vAt.y) * vec2(2.1, 5.6) + uBank.w;
  float wisps = noise(q + uTime * vec2(0., .05)) * .55 + noise(q * 2.2 + vec2(uTime * .09, -uTime * .07) + 7.) * .3 + noise(q * 4.7 - uTime * .1) * .15;
  ink = vec4(uMist, 1.) * down * smoothstep(.24, .7, wisps) * uLook.x;
}`;

const LINES_VERTEX = `
in vec4 aEnds;   // from where, to where, px
in vec4 aStroke; // how far it bends, how thick it is, how strong, and how far it waves, px
out vec2 vAlong; // px along it and across it
out float vStrong;
flat out vec2 vStroke;
vec2 on(float t) {
  vec2 mid = (aEnds.xy + aEnds.zw) * .5 + vec2(0., aStroke.x);
  vec2 at = mix(mix(aEnds.xy, mid, t), mix(mid, aEnds.zw, t), t);
  float row = aEnds.y * .021;
  at.y += aStroke.w * (sin(at.x * .0082 + uTime * .7 + row) + .55 * sin(at.x * .019 + uTime * 1.2 + row * 2.3));
  return at;
}
void main() {
  float s = float(gl_VertexID / 2) / 20., side = float(gl_VertexID % 2) * 2. - 1.;
  float len = max(distance(aEnds.xy, aEnds.zw), 1.), half_ = aStroke.y * .5, over = (half_ + 1.) / len;
  float t = mix(-over, 1. + over, s);
  vec2 along = normalize(on(t + .02) - on(t - .02));
  vAlong = vec2((t - .5) * len, side * (half_ + 1.));
  vStroke = vec2(len, aStroke.y);
  // its tail thins out
  vStrong = aStroke.z * (aStroke.w > 0. ? 1. - .75 * s * s : 1.);
  gl_Position = put(on(t) + vec2(-along.y, along.x) * vAlong.y);
}`;
const LINES_FRAGMENT = `
in vec2 vAlong;
in float vStrong;
flat in vec2 vStroke;
uniform vec3 uInk;
out vec4 ink;
void main() {
  float r = vStroke.y * .5;
  float d = length(vec2(max(abs(vAlong.x) - vStroke.x * .5 + r, 0.), vAlong.y)) - r;
  ink = vec4(uInk, 1.) * clamp(.5 - d * uDpr, 0., 1.) * vStrong;
}`;

/** numbers for each peak, and for each line */
const PEAK_FLOATS = 9;
const LINE_FLOATS = 8;
const MOST_LINES = DASH_STRIPS.reduce((n, strip) => n + strip.segments.length, 0) + BIRD_FLOCKS.reduce((n, flock) => n + flock.birds.length * 2, 0);

/** A bank of mist, which hangs in front of the peaks before this one. */
type Bank = { before: number; size: number; thick: number; own: number };

export class Mountains implements Scene {
  private readonly peaks: Program;
  private readonly mist: Program;
  private readonly lines: Program;
  private readonly plates: Plates;
  private readonly corners: WebGLBuffer;
  private readonly peakBuffer: WebGLBuffer;
  private readonly lineBuffer: WebGLBuffer;
  private readonly peakShape: WebGLVertexArrayObject;
  private readonly mistShape: WebGLVertexArrayObject;
  private readonly lineShape: WebGLVertexArrayObject;
  private readonly lineData = new Float32Array(MOST_LINES * LINE_FLOATS);
  private rush = 0;
  /** rows gone by, units gone to the side, and how long the wind has blown, s */
  private flown = 40;
  private aside = 0;
  private blown = 0;

  constructor(private readonly gl: GL) {
    this.peaks = build(gl, COMMON, PEAKS_VERTEX, PEAKS_FRAGMENT);
    this.mist = build(gl, COMMON, MIST_VERTEX, MIST_FRAGMENT);
    this.lines = build(gl, COMMON, LINES_VERTEX, LINES_FRAGMENT);
    this.plates = new Plates(gl, PEAKS, true);
    this.corners = gl.createBuffer()!;
    this.peakBuffer = gl.createBuffer()!;
    this.lineBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.mistShape = gl.createVertexArray()!;
    gl.bindVertexArray(this.mistShape);
    this.mist.read("aCorner", 2, 2, 0);
    this.peakShape = gl.createVertexArray()!;
    gl.bindVertexArray(this.peakShape);
    this.peaks.read("aCorner", 2, 2, 0);
    this.lineShape = gl.createVertexArray()!;
    gl.bindVertexArray(this.lineShape);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
    this.lines.read("aEnds", 4, LINE_FLOATS, 0, 1);
    this.lines.read("aStroke", 4, LINE_FLOATS, 4, 1);
    gl.bindVertexArray(null);
  }

  load() {
    return this.plates.load();
  }

  fit() {}

  arrive() {
    this.rush = RUSH;
  }

  step({ t }: View, dt: number) {
    this.rush *= Math.exp(-dt / SPENT);
    this.flown += dt * SPEED * (1 + this.rush);
    this.blown += dt * (1 + 0.3 * Math.sin(t * 0.31) + this.rush * 0.8);
    // it turns to one side and then to the other
    this.aside = 0.34 * Math.sin(t * 0.13) + 0.16 * Math.sin(t * 0.057 + 2);
  }

  /** Sets out the peaks that can be seen, the farthest first, and the mist between them. */
  private range({ w, h, night }: View) {
    const { aspects } = this.plates;
    const { flown, aside } = this;
    const data: number[] = [];
    const banks: Bank[] = [];
    const horizon = h * (HORIZON + LOWER * smoothstep(1, 1.8, h / w));
    // the nearest have to reach the bottom
    const unit = Math.max(UNIT * Math.min(h / 900, w / 1100, 1.3), ((h - horizon) * GONE * 1.03) / ABOVE);
    const strong = lerp(...PEAK, night);
    const add = (plate: number, x: number, foot: number, tall: number, mirrored: boolean, ink: number, hide: number, size: number, row: number) => {
      const wide = tall * aspects[plate];
      if (x + wide / 2 < -10 || x - wide / 2 > w + 10 || foot - tall > h + 10) return;
      data.push(x, foot - tall / 2, mirrored ? -wide : wide, tall, plate, strong * ink, hide, size, row);
    };

    // the skyline hardly moves
    const gap = w / Math.max(5, Math.round(SKYLINE * clamp(w / 1374, 0.4, 1.4)));
    for (let i = -2; i * gap < w + gap * 2; i++) {
      const tall = SKYLINE_TALL * clamp(h / 900, 0.7, 1.2) * lerp(0.66, 1.25, own(i, 1, 0));
      const x = (i + own(i, 3, 0) * 0.7) * gap - aside * unit * 0.035;
      add(Math.floor(own(i, 2, 0) * 4), x, horizon + 56 + tall * 0.2, tall, own(i, 4, 0) > 0.5, 0.09, 1, unit / FAR, i);
    }

    const rows: { d: number; row: number; i: number; mist?: boolean }[] = [];
    for (let row = Math.ceil(flown + GONE - 1); row - flown < FAR + 1; row++) {
      for (const half of [0, 1]) {
        // each row has those at the back and those in front
        const d = row + half * 0.5 - flown;
        if (d < GONE || d > FAR) continue;
        const side = ((w / 2) * d) / unit + 0.6;
        const shift = own(row, half, 9) * 2;
        for (let i = Math.ceil((aside - side) / (GAP * 2) - shift); i <= (aside + side) / (GAP * 2) - shift; i++) {
          rows.push({ d, row: row * 2 + half, i: i + shift });
        }
      }
      const d = row - 0.25 - flown;
      if (row % BANKS === 0 && d > GONE && d < FAR) rows.push({ d, row, i: 0, mist: true });
    }
    rows.sort((a, b) => b.d - a.d);
    for (const { d, row, i, mist } of rows) {
      const size = unit / d;
      if (mist) {
        const thick = smoothstep(GONE, GOING, d) * (1 - smoothstep(FAR - 3, FAR, d));
        banks.push({ before: data.length / PEAK_FLOATS, size, thick, own: own(row, 3, 7) * 90 });
        continue;
      }
      const n = Math.floor(i);
      const near = clamp((1 / d - 1 / FAR) / (1 / GOING - 1 / FAR), 0, 1);
      const there = smoothstep(GONE, GOING, d) * smoothstep(FAR, FAR - 2.2, d);
      add(
        // the widest one would soon be everywhere
        [0, 1, 1, 2, 2, 3, 3][Math.floor(own(row, n, 3) * 7)],
        w / 2 + (i * GAP * 2 + (own(row, n, 2) - 0.5) * 0.5 - aside) * size,
        horizon + ABOVE * size,
        TALL * lerp(0.74, 1.28, own(row, n, 1) ** 1.3) * size,
        own(row, n, 5) > 0.5,
        lerp(0.07, 0.38, near) * there,
        there,
        size,
        row,
      );
    }
    return { data: new Float32Array(data), banks, horizon };
  }

  private sky({ w, h, t, night }: View) {
    const { lineData: data, blown } = this;
    let k = 0;
    const line = (x0: number, y0: number, x1: number, y1: number, bend: number, thick: number, strong: number, waves: number) => {
      data.set([x0, y0, x1, y1, bend, thick, strong, waves], k);
      k += LINE_FLOATS;
    };
    DASH_STRIPS.forEach((strip, i) => {
      const went = blown * lerp(...WIND, fract(i * 0.618 + 0.31)) * clamp(w / 1374, 0.6, 1.2);
      const y = h * (1 - strip.bottom / 100) - strip.thickness / 2;
      for (const { left, width, opacity } of strip.segments) {
        const long = (width / 100) * w;
        const x = ((((left / 100) * w - went) % (w * ROUND)) + w * ROUND) % (w * ROUND) - long;
        line(x, y, x + long, y, 0, strip.thickness, lerp(...LINE, night) * opacity, 2.6);
      }
    });
    for (const flock of BIRD_FLOCKS) {
      const p = fract((t - flock.delay) / flock.cycle);
      if (p > 0.36) continue;
      const strong = lerp(...BIRD, night) * smoothstep(0, 0.02, p) * (1 - smoothstep(0.33, 0.36, p));
      const x0 = (parseFloat(flock.startLeft) / 100) * w + (parseFloat(flock.distance) / 100) * (w + 66) * (p / 0.36);
      const y0 = (flock.top / 100) * (SKY_REGION_HEIGHT / 100) * h;
      for (const { x: dx, y: dy, scale: s, bobDelay } of flock.birds) {
        // their wings beat now and then
        const beat = Math.sin(t * 7.5 + dx) * smoothstep(0.35, 0.8, Math.sin(t * 0.9 + dy * 0.3));
        const x = x0 + dx;
        const y = y0 + dy + 1.4 * Math.sin((t - bobDelay) * 0.56);
        const wing = (-2.4 - 1.2 * beat) * s;
        line(x + 0.8 * s, y + (4.4 - beat) * s, x + 5 * s, y + 3.6 * s, wing, 0.9, strong, 0);
        line(x + 5 * s, y + 3.6 * s, x + 9.2 * s, y + (4.4 - beat) * s, wing, 0.9, strong, 0);
      }
    }
    return k;
  }

  draw(view: View) {
    const { gl, peaks, mist, lines, aside } = this;
    const { w, h, dpr, t, night, behind } = view;
    const ink = colorAt(INK, night);
    const paper = colorAt(PAPER, behind);
    const common = { uSize: [w, h], uDpr: [dpr], uTime: [t], uInk: ink };
    gl.clear(gl.COLOR_BUFFER_BIT);

    const count = this.sky(view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.lineData.subarray(0, count), gl.DYNAMIC_DRAW);
    lines.use(common);
    gl.bindVertexArray(this.lineShape);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 42, count / LINE_FLOATS);

    if (this.plates.aspects.length === 0) return;
    const { data, banks, horizon } = this.range(view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.peakBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    peaks.use({ ...common, uPaper: paper, uMiddle: [w / 2, horizon, aside] });
    mist.use({ ...common, uMist: paper.map((c, i) => lerp(c, ink[i], MIST)) });
    let from = 0;
    for (const bank of [...banks, null]) {
      const to = bank ? bank.before : data.length / PEAK_FLOATS;
      if (to > from) {
        peaks.use({});
        gl.bindVertexArray(this.peakShape);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.peakBuffer);
        peaks.read("aBox", 4, PEAK_FLOATS, from * PEAK_FLOATS, 1);
        peaks.read("aLook", 4, PEAK_FLOATS, from * PEAK_FLOATS + 4, 1);
        peaks.read("aRow", 1, PEAK_FLOATS, from * PEAK_FLOATS + 8, 1);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
        from = to;
      }
      if (!bank || bank.thick < 0.01) continue;
      mist.use({ uBank: [w / 2, horizon, bank.size, bank.own], uLook: [0.86 * bank.thick, aside] });
      gl.bindVertexArray(this.mistShape);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.bindVertexArray(null);
  }
}

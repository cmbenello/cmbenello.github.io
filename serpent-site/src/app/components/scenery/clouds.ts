/*
  The second page's sky: drawn clouds at four depths that the wind carries
  along, the near ones faster. Their curls wind and unwind, and their tails
  follow the wind. Every so often they ease apart, and light comes through.
*/

import { build, type GL, type Program } from "../drawing";
import { Plates, type Plate } from "./plates";
import { COMMON, PAPER, between, clamp, colorAt, lerp, smoothstep, type Scene, type View } from "./scene";

/** the most curls a cloud has */
const CURLS = 3;
/** All of them face left, into the wind. Their curls: where, as shares of width and height, and how far they reach, of the width */
const CLOUDS: readonly (Plate & { curls: readonly (readonly [number, number, number])[] })[] = [
  { src: "/clouds/cloud2.webp", curls: [[0.355, 0.37, 0.1], [0.51, 0.4, 0.07]] },
  { src: "/clouds/cloud3.webp", curls: [[0.435, 0.58, 0.09], [0.63, 0.4, 0.1]] },
  { src: "/clouds/cloud4.webp", curls: [[0.335, 0.53, 0.075], [0.44, 0.42, 0.06]] },
  { src: "/clouds/cloud6.webp", curls: [[0.345, 0.395, 0.09], [0.54, 0.405, 0.1]] },
  { src: "/clouds/cloud7.webp", curls: [[0.465, 0.42, 0.11]] },
  { src: "/clouds/cloud8.webp", mirrored: true, curls: [[0.29, 0.425, 0.15]] },
  { src: "/clouds/cloud9.webp", curls: [[0.385, 0.54, 0.1], [0.52, 0.43, 0.08], [0.655, 0.48, 0.08]] },
  { src: "/clouds/cloud10.webp", curls: [[0.415, 0.42, 0.065], [0.517, 0.39, 0.065], [0.635, 0.415, 0.055]] },
];

/** the farthest first: how many more there are than a base number, how big and how strong they are, and px per second */
const DEPTHS = [
  { more: 13, size: 0.4, strong: 0.2, speed: 6 },
  { more: 10, size: 0.56, strong: 0.24, speed: 10 },
  { more: 7, size: 0.74, strong: 0.32, speed: 16 },
  { more: 4, size: 1, strong: 0.44, speed: 25 },
] as const;
/** how many times faster the wind is when the page comes into view, and how soon that is spent, s */
const RUSH = 9;
const SPENT = 0.7;

/** when they ease apart, s: how often, and how long it takes them to open, stay and close */
const EVERY = [8, 15] as const;
const OPEN = 5;
const STAY = 4;
const CLOSE = 6.5;
const APART = OPEN + STAY + CLOSE;
/** how far around, of the frame's shorter side */
const AROUND = 0.4;

/** colour by theme, and how strong their lines and the wash between them are: [day, night] */
const COLOR = [[225, 77, 82], [230, 225, 216]] as const;
const LINES = [0.9, 0.5] as const;
const WASH = [0.18, 0.12] as const;
/** how well they hide the ones behind them */
const HIDES = 0.75;

const VERTEX = `
in vec2 aCorner;
in vec4 aBox;  // its middle and its size, px
in vec4 aLook; // which drawing, how strong, how it is tilted, a number of its own
uniform vec4 uCurls[${CLOUDS.length * CURLS}];
uniform vec4 uGap; // where they are apart: x, y, how far around, px, and how much
out vec2 vUv;
out float vStrong, vSolid;
flat out float vPlate;

vec2 turned(vec2 p, float by) {
  return vec2(p.x * cos(by) - p.y * sin(by), p.x * sin(by) + p.y * cos(by));
}

void main() {
  float own = aLook.w;
  vUv = aCorner;
  vPlate = aLook.x;
  vec2 p = (aCorner - .5) * aBox.zw, bent = p;
  // the curls wind and unwind, each in its own time
  for (int i = 0; i < ${CURLS}; i++) {
    vec4 curl = uCurls[int(vPlate) * ${CURLS} + i];
    if (curl.z <= 0.) continue;
    vec2 from = p - (curl.xy - .5) * aBox.zw;
    float r = length(from) / (curl.z * aBox.z);
    float by = .6 * sin(uTime * (.66 + .14 * float(i)) + own + float(i) * 2.1);
    bent += turned(from, by * exp(-r * r * 1.3)) - from;
  }
  // and the wind runs along it, most of all in its tail
  float tail = smoothstep(.1, 1., aCorner.x);
  bent.y += aBox.z * mix(.012, .036, tail) * sin(aCorner.x * 6.6 - uTime * 1.1 + own * 3.);
  bent.x += aBox.z * .02 * sin(aCorner.y * 5. + uTime * .6 + own * 5.);

  // it bends round where they are apart, and is thinner there
  vec2 off = aBox.xy + bent * .36 - uGap.xy;
  float far = max(length(off), 1.);
  float close = uGap.w * exp(-far * far / (2. * uGap.z * uGap.z));
  vec2 away = off / far;
  vec2 at = aBox.xy + turned(bent, aLook.z) + (away * .62 + vec2(-away.y, away.x) * .2) * close * uGap.z;
  vStrong = aLook.y * (1. - close * .6);
  vSolid = ${HIDES} * (1. - close);
  gl_Position = put(at);
}`;
const FRAGMENT = `
in vec2 vUv;
in float vStrong, vSolid;
flat in float vPlate;
uniform sampler2DArray uPlates;
uniform vec3 uInk, uPaper;
uniform vec2 uLook; // how strong the lines are, and the wash between them
out vec4 ink;
void main() {
  vec2 it = texture(uPlates, vec3(vUv, vPlate)).rg;
  float a = vStrong * mix(it.g * uLook.y, uLook.x, it.r);
  // it is filled with paper, so that little shows through it
  float body = it.g * vSolid * (1. - a);
  ink = vec4(uInk * a + uPaper * body, a + body);
}`;

const LIGHT_VERTEX = `
in vec2 aCorner;
uniform vec4 uGap;
out vec2 vFrom;
void main() {
  vFrom = aCorner * 2. - 1.;
  gl_Position = put(uGap.xy + vFrom * uGap.z * vec2(1.35, 1.));
}`;
const LIGHT = `
in vec2 vFrom;
uniform vec4 uGap;
uniform vec3 uInk;
out vec4 ink;
void main() {
  // its edge is uneven, as the clouds are
  float far = length(vFrom * vec2(1., 1.3)) + (noise(vFrom * 2.4 + uTime * .14) - .5) * .5;
  float a = smoothstep(1., 0., far) * smoothstep(1., .7, length(vFrom));
  // a little grain, so that it has no steps in it
  a = .15 * uGap.w * a + (hash(gl_FragCoord.xy) - .5) / 255.;
  ink = vec4(uInk, 1.) * max(a, 0.);
}`;

/** so many squares to each, for it to bend */
const COLS = 28;
const ROWS = 10;
const FLOATS = 8;

type Cloud = {
  /** which of the depths it is at */
  depth: number;
  plate: number;
  x: number;
  y: number;
  size: number;
  speed: number;
  strong: number;
  tilt: number;
  own: number;
};

export class Clouds implements Scene {
  private readonly program: Program;
  private readonly light: Program;
  private readonly plates: Plates;
  private readonly sheet: WebGLVertexArrayObject;
  private readonly corners: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private readonly curls: number[];
  private clouds: Cloud[] = [];
  private data = new Float32Array(0);
  private w = 1;
  private h = 1;
  private rush = 0;
  /** where they are apart, and when they next begin to ease apart, s */
  private gap = [0, 0, 1, 0];
  private spot = { x: 0.6, y: 0.45, angle: 0 };
  private next = 5;

  constructor(private readonly gl: GL) {
    const program = (this.program = build(gl, COMMON, VERTEX, FRAGMENT));
    const light = (this.light = build(gl, COMMON, LIGHT_VERTEX, LIGHT));
    this.plates = new Plates(gl, CLOUDS, false);
    this.curls = CLOUDS.flatMap(({ curls }) => Array.from({ length: CURLS }, (_, i) => [...(curls[i] ?? [0, 0, 0]), 0]).flat());

    const at: number[] = [];
    const order: number[] = [];
    for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) at.push(x / COLS, y / ROWS);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = y * (COLS + 1) + x;
        const j = i + COLS + 1;
        order.push(i, i + 1, j, j, i + 1, j + 1);
      }
    }
    this.sheet = gl.createVertexArray()!;
    gl.bindVertexArray(this.sheet);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(at), gl.STATIC_DRAW);
    program.read("aCorner", 2, 2, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
    this.buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    program.read("aBox", 4, FLOATS, 0, 1);
    program.read("aLook", 4, FLOATS, 4, 1);

    this.corners = gl.createVertexArray()!;
    gl.bindVertexArray(this.corners);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    light.read("aCorner", 2, 2, 0);
    gl.bindVertexArray(null);
  }

  load() {
    return this.plates.load();
  }

  fit(w: number, h: number) {
    this.w = w;
    this.h = h;
    const base = Math.max(6, Math.round(w / 150));
    this.clouds = [];
    DEPTHS.forEach((_, depth) => {
      for (let i = 0; i < base + DEPTHS[depth].more; i++) this.clouds.push(this.place({ depth } as Cloud, () => between(-0.1, 1.1) * w));
    });
    this.data = new Float32Array(this.clouds.length * FLOATS);
  }

  /** Gives a cloud a new shape, where there is the most room for it. */
  private place(cloud: Cloud, x: () => number) {
    const { size, strong, speed } = DEPTHS[cloud.depth];
    let best = -1;
    for (let go = 0; go < 12; go++) {
      // most of them are high up, and those are bigger
      const low = clamp(Math.random() ** 1.4, 0.03, 0.98);
      const at = { x: x(), y: (0.07 + 0.86 * low) * this.h, size: Math.min(this.w, this.h) * 0.4 * size * between(0.72, 1.27) * (1 - low * 0.4) };
      let room = 9;
      for (const other of this.clouds) {
        if (other === cloud) continue;
        const apart = Math.hypot(at.x - other.x, (at.y - other.y) * 2.2) / (at.size + other.size);
        // it may well pass in front of others, but has to keep away from those that go at its own speed
        room = Math.min(room, apart * (1 + Math.abs(other.depth - cloud.depth) * 0.7));
      }
      if (room <= best) continue;
      best = room;
      Object.assign(cloud, at, { strong: strong * between(0.65, 1) * (1 - low * 0.15) });
    }
    cloud.plate = Math.floor(Math.random() * CLOUDS.length);
    cloud.speed = speed * between(0.85, 1.15);
    cloud.tilt = between(-0.06, 0.06);
    cloud.own = between(0, 40);
    return cloud;
  }

  arrive() {
    this.rush = RUSH;
  }

  step({ w, h, t }: View, dt: number) {
    this.rush *= Math.exp(-dt / SPENT);
    // it blows in gusts
    const wind = 1 + 0.35 * Math.sin(t * 0.23) + 0.2 * Math.sin(t * 0.41 + 2) + this.rush;
    for (const cloud of this.clouds) {
      cloud.x -= cloud.speed * wind * dt;
      // gone with the wind: the next one comes in on the other side
      if (cloud.x < -cloud.size * 0.7) this.place(cloud, () => w + cloud.size * 0.7);
    }

    let since = t - this.next;
    if (since > APART) {
      this.next = t + between(...EVERY);
      since = t - this.next;
      this.spot = { x: between(0.28, 0.72), y: between(0.28, 0.66), angle: between(0, Math.PI * 2) };
    }
    const small = Math.min(w, h);
    const went = small * 0.06 * clamp(since / APART, 0, 1);
    this.gap = [
      this.spot.x * w + Math.cos(this.spot.angle) * went,
      this.spot.y * h + Math.sin(this.spot.angle) * went,
      small * AROUND,
      smoothstep(0, OPEN, since) * (1 - smoothstep(OPEN + STAY, APART, since)),
    ];
  }

  draw({ w, h, dpr, t, night, behind }: View) {
    const { gl, program, light, clouds, data, plates, gap } = this;
    gl.clear(gl.COLOR_BUFFER_BIT);
    const common = { uSize: [w, h], uDpr: [dpr], uTime: [t], uInk: colorAt(COLOR, night), uGap: gap };
    if (gap[3] > 0.004) {
      light.use(common);
      gl.bindVertexArray(this.corners);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (plates.aspects.length === 0) return;
    clouds.forEach((cloud, i) => {
      const bob = Math.sin(t * 0.32 + cloud.own) * cloud.size * 0.022;
      const tall = cloud.size / plates.aspects[cloud.plate];
      data.set([cloud.x, cloud.y + bob, cloud.size, tall, cloud.plate, cloud.strong, cloud.tilt, cloud.own], i * FLOATS);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    program.use({ ...common, uPaper: colorAt(PAPER, behind), uCurls: this.curls, uLook: [lerp(...LINES, night), lerp(...WASH, night)] });
    gl.bindVertexArray(this.sheet);
    gl.drawElementsInstanced(gl.TRIANGLES, COLS * ROWS * 6, gl.UNSIGNED_SHORT, 0, clouds.length);
    gl.bindVertexArray(null);
  }
}

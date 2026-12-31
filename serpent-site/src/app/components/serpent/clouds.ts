/*
  The second page's sky: drawn clouds in four layers, drifting and bobbing,
  that part now and then around a soft glow. Some hang in front of the
  serpent and some behind it, so that it threads its way through them.
*/

import { newProgram, layout, type GL, type Program, type View } from "./gl";
import type { Plates, PlateSource, Print } from "./plates";
import { clamp, lerp, smoothstep } from "./math";
import type { Spot } from "./quiet";

export const CLOUD_PLATES: readonly PlateSource[] = [2, 3, 4, 6, 7, 8, 9, 10].map((n) => ({
  src: `/clouds/cloud${n}.webp`,
  peak: false,
}));

/** the long flat ones with a firm outline, which are the best to wrap round */
const LONG = [6, 4, 3, 6, 1] as const;

const TAU = Math.PI * 2;
/** ink by theme: [night, day] */
const LINE = [0.5, 0.9] as const;
const WASH = [0.12, 0.18] as const;
export const cloudInk = (night: number) => [
  lerp(225, 230, night) / 255,
  lerp(77, 225, night) / 255,
  lerp(82, 216, night) / 255,
];

// Every so often the clouds ease apart around a drifting spot, a soft glow
// breaks through from behind, and they close again.
const PART_EVERY = [14, 26] as const;
const PART_OPEN = 7;
const PART_HOLD = 6;
const PART_CLOSE = 7;
const PART_RADIUS = 0.4; // of the frame's shorter side
const PART_PUSH = 0.55; // of that radius
const PART_THIN = 0.55;
const PART_GLOW = 0.16;
const PART_DRIFT = 0.04;

type Cloud = {
  plate: number;
  x: number;
  y: number;
  scale: number;
  speed: number;
  drift: number;
  sway: number;
  opacity: number;
  flip: number;
  tilt: number;
  phase: number;
  pulse: number;
  wander: number;
  /** how readily it moves out of the way */
  loose: number;
  front: boolean;
};

const GLOW_VERTEX = `
in vec2 aCorner;
uniform vec3 uSpot;
out vec2 vUv;
void main() {
  vUv = aCorner * 2. - 1.;
  gl_Position = place(uSpot.xy + vUv * uSpot.z + vec2(0., uScene.x));
}`;
const GLOW = `
in vec2 vUv;
uniform vec3 uInk;
uniform float uGlow;
out vec4 ink;
void main() {
  float a = clamp((1. - length(vUv)) / .95, 0., 1.) * uGlow * uScene.y;
  ink = vec4(uInk * a, a);
}`;

export class Clouds {
  readonly prints: Print[] = [];

  /** which of the prints hang where there is no text */
  readonly open: number[] = [];

  private clouds: Cloud[] = [];
  private w = 1;
  private h = 1;
  private age = 0;
  private until: number = PART_EVERY[0] * 0.5;
  private spot = { x: 0.5, y: 0.45, angle: 0 };
  private readonly glow: Program;
  private readonly quad: WebGLVertexArrayObject;
  private pressure = 0;
  private fx = 0;
  private fy = 0;

  constructor(
    private readonly gl: GL,
    private readonly plates: Plates,
    /** where the cloud plates start in the stack */
    private readonly first: number,
  ) {
    this.glow = newProgram(gl, GLOW_VERTEX, GLOW);
    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    layout(gl, this.glow, [["aCorner", 2]]);
    gl.bindVertexArray(null);
  }

  get ready() {
    return this.clouds.length > 0;
  }

  /** @param spots blank places on the page, the roomiest first, for a few big clouds */
  scatter(w: number, h: number, spots: readonly Spot[]) {
    this.w = w;
    this.h = h;
    this.clouds = [];
    this.open.length = 0;
    const base = Math.max(6, Math.round(w / 150));
    const layers = [
      { count: base + 4, scale: 1, speed: 3.4, opacity: 0.44, front: 0.55 },
      { count: base + 7, scale: 0.74, speed: 2.4, opacity: 0.32, front: 0.4 },
      { count: base + 10, scale: 0.56, speed: 1.7, opacity: 0.24, front: 0.15 },
      { count: base + 13, scale: 0.4, speed: 1.2, opacity: 0.2, front: 0 },
    ];
    const pad = h * 0.08;
    const spare = [...spots];
    const small = Math.min(w, h);
    for (const layer of layers) {
      for (let i = 0; i < layer.count; i++) {
        // a few of the biggest go where there is room, for the serpent to wrap round
        const spot = layer.scale > 0.7 && i % 2 === 0 ? spare.shift() : undefined;
        const plate = spot
          ? LONG[this.open.length % LONG.length]
          : Math.floor(Math.random() * CLOUD_PLATES.length);
        const aspect = this.plates.plates[this.first + plate]?.aspect ?? 1.5;
        const down = spot
          ? (spot.y - pad) / (h - pad * 2)
          : clamp(Math.pow(Math.random(), 1.6), 0.04, 0.98);
        if (spot) this.open.push(this.clouds.length);
        this.clouds.push({
          plate,
          x: spot ? spot.x : Math.random() * w,
          y: pad + down * (h - pad * 2),
          scale: spot
            ? clamp(spot.room * 2, 130, 330) / (small * 0.4)
            : (0.72 + Math.random() * 0.55) *
              layer.scale *
              (aspect < 0.9 ? 1.1 : 1) *
              clamp(1 - down * 0.45, 0.55, 1),
          // and those stay about where they are
          speed: spot
            ? 0
            : layer.speed * (0.5 + Math.random() * 0.6) * (Math.random() > 0.2 ? 1 : -1),
          drift: 3.5 + Math.random() * 5.5,
          sway: 0.06 + Math.random() * 0.1,
          opacity:
            layer.opacity * (spot ? 1 : (0.65 + Math.random() * 0.35) * (0.85 + (1 - down) * 0.15)),
          flip: Math.random() > 0.5 ? 1 : -1,
          tilt: (Math.random() * 2 - 1) * 0.06,
          phase: Math.random() * TAU,
          pulse: 0.02 + Math.random() * 0.03,
          wander: 6 + Math.random() * 8,
          loose: spot ? 0.15 : 1,
          front: spot !== undefined || Math.random() < layer.front,
        });
      }
    }
  }

  /** @param t seconds, for the slow swaying */
  step(dt: number, t: number, night: number) {
    const { w, h, prints } = this;
    prints.length = 0;
    if (!this.ready) return;

    this.age += dt;
    let since = this.age - this.until;
    if (since > PART_OPEN + PART_HOLD + PART_CLOSE) {
      this.until = this.age + lerp(...PART_EVERY, Math.random());
      since = this.age - this.until;
    }
    if (since < 0) {
      this.spot.x = 0;
    } else if (this.spot.x === 0) {
      this.spot = {
        x: 0.3 + Math.random() * 0.4,
        y: 0.28 + Math.random() * 0.36,
        angle: Math.random() * TAU,
      };
    }
    const pressure = (this.pressure =
      since < 0
        ? 0
        : smoothstep(0, PART_OPEN, since) *
          smoothstep(PART_OPEN + PART_HOLD + PART_CLOSE, PART_OPEN + PART_HOLD, since));
    const small = Math.min(w, h);
    const radius = small * PART_RADIUS;
    const gone = small * PART_DRIFT * clamp(since / (PART_OPEN + PART_HOLD + PART_CLOSE), 0, 1);
    const fx = (this.fx = this.spot.x * w + Math.cos(this.spot.angle) * gone);
    const fy = (this.fy = this.spot.y * h + Math.sin(this.spot.angle) * gone);

    const line = lerp(LINE[1], LINE[0], night);
    const wash = lerp(WASH[1], WASH[0], night);
    for (const cloud of this.clouds) {
      const plate = this.plates.plates[this.first + cloud.plate] ?? { aspect: 2 };
      cloud.x += cloud.speed * dt;
      const size = small * 0.4 * cloud.scale;
      const width = plate.aspect > 1 ? size : size * plate.aspect;
      const height = width / plate.aspect;
      const wrap = width * 1.2;
      if (cloud.x > w + wrap) cloud.x = -wrap;
      if (cloud.x < -wrap) cloud.x = w + wrap;

      let x = cloud.x + Math.sin(t * 0.12 + cloud.phase * 1.7) * cloud.wander;
      let y = cloud.y + Math.sin(t * cloud.sway + cloud.phase) * cloud.drift;
      let thin = 1;
      if (pressure > 0.001) {
        const dx = x - fx;
        const dy = y - fy;
        const far = Math.hypot(dx, dy) || 1;
        const near = Math.exp(-(far * far) / (2 * radius * radius));
        const push = pressure * radius * PART_PUSH * near * cloud.loose;
        x += (dx / far) * push;
        y += (dy / far) * push;
        thin = 1 - pressure * near * PART_THIN * cloud.loose;
      }
      const puff = 1 + Math.sin(t * 0.1 + cloud.phase) * cloud.pulse;
      const alpha = cloud.opacity * thin;
      prints.push({
        plate: this.first + cloud.plate,
        x,
        y,
        halfW: (width / 2) * puff * cloud.flip,
        halfH: (height / 2) * puff,
        tilt: cloud.tilt,
        line: line * alpha,
        wash: wash * alpha,
        give: 0.7,
        // a cloud hides no more than there is of it
        hide: cloud.front ? smoothstep(0.1, 0.22, alpha) : 0,
      });
    }
  }

  drawGlow(view: View, scene: readonly number[]) {
    if (this.pressure < 0.01) return;
    const { gl } = this;
    this.glow.use(view, {
      uScene: scene,
      uSpot: [this.fx, this.fy, Math.min(this.w, this.h) * PART_RADIUS * 0.9],
      uInk: cloudInk(view.night),
      uGlow: PART_GLOW * this.pressure,
    });
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

/*
  The creature's centre line and proportions. `stage` runs 0..3, a page each:
  a plain snake, then one with horns and its first legs, then a dragon.
  Everything eases from one to the next, so it can be drawn anywhere between.
*/

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

type Four = readonly [number, number, number, number];

/** A value that takes these four values on the four pages. */
export const grown = (stage: number, by: Four) => {
  const i = clamp(Math.floor(stage), 0, 2);
  return lerp(by[i], by[i + 1], clamp(stage - i, 0, 1));
};

/** px */
const HALF_WIDTH: Four = [9.5, 11, 13, 14];
const LENGTH: Four = [430, 540, 690, 760];
/** from one bend to the next but one */
const WAVE: Four = [172, 192, 224, 240];

export const sizeAt = (stage: number) => ({
  radius: grown(stage, HALF_WIDTH),
  length: grown(stage, LENGTH),
  wave: grown(stage, WAVE),
});

/** half-width by distance behind the snout, both in body radii */
type Outline = readonly (readonly [number, number])[];
const SNAKE: Outline = [
  [0, 0], [0.05, 0.2], [0.18, 0.36], [0.45, 0.5], [0.95, 0.66], [1.55, 0.84], [2.25, 1.02],
  [2.95, 1.12], [3.6, 1.06], [4.4, 0.86], [5.4, 0.7], [7, 0.68], [11, 0.82], [17, 0.97], [22, 1],
];
/** a broad nose, a long narrow muzzle, heavy brows and jaw */
const DRAGON: Outline = [
  [0, 0], [0.04, 0.26], [0.16, 0.42], [0.42, 0.52], [0.8, 0.46], [1.35, 0.45], [1.95, 0.6],
  [2.5, 0.86], [3.1, 0.92], [3.7, 1.04], [4.3, 0.82], [5.2, 0.66], [7, 0.72], [11, 0.88], [17, 0.98], [22, 1],
];

const along = (line: Outline, q: number) => {
  const last = line[line.length - 1];
  if (q >= last[0]) return last[1];
  let i = 0;
  while (line[i + 1][0] < q) i++;
  const [q0, w0] = line[i];
  const [q1, w1] = line[i + 1];
  return lerp(w0, w1, (q - q0) / (q1 - q0));
};

export const RINGS = 176;
/** rings packed into the head, where the outline curves fastest */
const HEAD_RINGS = 30;
const HEAD_REACH = 6;

/** A frame riding on the spine. */
export type Perch = {
  x: number;
  y: number;
  /** unit tangent, pointing toward the head */
  tx: number;
  ty: number;
  /** 0 = out of sight, 1 = fully there */
  open: number;
  /** half-width in px */
  half: number;
};

/** The body's centre line, nose first, plus how much of it shows. */
export class Spine {
  readonly x = new Float32Array(RINGS);
  readonly y = new Float32Array(RINGS);
  readonly tx = new Float32Array(RINGS);
  readonly ty = new Float32Array(RINGS);
  readonly open = new Float32Array(RINGS);
  readonly half = new Float32Array(RINGS);
  /** 0 = a snake's head, 1 = a dragon's */
  face = 0;
  radius = 1;
  length = 1;
  wave = 1;

  /** distance behind the snout of ring i, in px */
  at(i: number) {
    const head = HEAD_REACH * this.radius;
    return i < HEAD_RINGS
      ? head * Math.pow(i / HEAD_RINGS, 1.6)
      : lerp(head, this.length, (i - HEAD_RINGS) / (RINGS - 1 - HEAD_RINGS));
  }

  /** the ring at a distance behind the snout, as a fraction */
  ringAt(d: number) {
    const head = HEAD_REACH * this.radius;
    return d < head
      ? HEAD_RINGS * Math.pow(Math.max(0, d) / head, 1 / 1.6)
      : lerp(HEAD_RINGS, RINGS - 1, Math.min(1, (d - head) / (this.length - head)));
  }

  /** call once x, y and open are filled */
  finish() {
    const { x, y, tx, ty, half, radius } = this;
    for (let i = 0; i < RINGS; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(RINGS - 1, i + 1);
      const dx = x[a] - x[b];
      const dy = y[a] - y[b];
      const l = Math.hypot(dx, dy) || 1;
      tx[i] = dx / l;
      ty[i] = dy / l;
      const d = this.at(i);
      const tail = clamp((d / this.length - 0.48) / 0.52, 0, 1);
      half[i] =
        lerp(along(SNAKE, d / radius), along(DRAGON, d / radius), this.face) *
        Math.pow(1 - Math.pow(tail, 1.55), 0.95) *
        lerp(0.6, 1, this.open[i]) *
        radius;
    }
  }

  perch(d: number): Perch {
    const u = clamp(this.ringAt(d), 0, RINGS - 1.001);
    const i = Math.floor(u);
    const f = u - i;
    const tx = lerp(this.tx[i], this.tx[i + 1], f);
    const ty = lerp(this.ty[i], this.ty[i + 1], f);
    const l = Math.hypot(tx, ty) || 1;
    return {
      x: lerp(this.x[i], this.x[i + 1], f),
      y: lerp(this.y[i], this.y[i + 1], f),
      tx: tx / l,
      ty: ty / l,
      open: lerp(this.open[i], this.open[i + 1], f),
      half: lerp(this.half[i], this.half[i + 1], f),
    };
  }
}

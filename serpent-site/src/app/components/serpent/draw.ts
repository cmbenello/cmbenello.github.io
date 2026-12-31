/*
  The serpent seen from directly above, drawn in ink on a 2D canvas: rows of
  overlapping scales wrapped round the body and lit from one side. `stage`
  runs 0..3: plain, then a diamondback, then horned with a raised spine, then
  hooded. Everything eases in, so it can be drawn anywhere in between.
*/

import type { Rgb, Theme } from "./theme";

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** half-width, length and slither wavelength in px, at each stage */
const SIZES: readonly (readonly [number, number, number])[] = [
  [9.5, 430, 172],
  [10, 470, 180],
  [10.5, 510, 188],
  [11, 550, 196],
];

export const sizeAt = (stage: number) => {
  const i = clamp(Math.floor(stage), 0, SIZES.length - 2);
  const f = clamp(stage - i, 0, 1);
  const at = (k: 0 | 1 | 2) => lerp(SIZES[i][k], SIZES[i + 1][k], f);
  return { radius: at(0), length: at(1), wave: at(2) };
};

/** how much wider the hood makes the neck, in body radii on each side */
const HOOD = 1.2;

/** half-width by distance behind the snout, both in body radii */
const HEAD: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.05, 0.2],
  [0.18, 0.36],
  [0.45, 0.5],
  [0.95, 0.66],
  [1.55, 0.84],
  [2.25, 1.02],
  [2.95, 1.12],
  [3.6, 1.06],
  [4.4, 0.86],
  [5.4, 0.7],
  [7, 0.68],
  [11, 0.82],
  [17, 0.97],
  [22, 1],
];

const headWidth = (q: number) => {
  if (q >= HEAD[HEAD.length - 1][0]) return 1;
  let i = 0;
  while (HEAD[i + 1][0] < q) i++;
  const [q0, w0] = HEAD[i];
  const [q1, w1] = HEAD[i + 1];
  return lerp(w0, w1, (q - q0) / (q1 - q0));
};

export const RINGS = 168;
/** rings packed into the head, where the outline curves fastest */
const HEAD_RINGS = 26;
const HEAD_REACH = 6;

/** The body's centre line, nose first, plus how much of it shows. */
export class Spine {
  readonly x = new Float32Array(RINGS);
  readonly y = new Float32Array(RINGS);
  /** unit tangent, pointing toward the head */
  readonly tx = new Float32Array(RINGS);
  readonly ty = new Float32Array(RINGS);
  /** 0 = out of sight, 1 = fully there */
  readonly open = new Float32Array(RINGS);
  /** half-width in px */
  readonly half = new Float32Array(RINGS);
  /** 0 = round, 1 = spread flat, as the hood is */
  readonly flat = new Float32Array(RINGS);
  /** how far the hood is spread, 0..1 */
  hood = 0;
  radius = 1;
  length = 1;
  /** px from one bend to the next but one */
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
    const { x, y, tx, ty, half, flat, hood, radius } = this;
    for (let i = 0; i < RINGS; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(RINGS - 1, i + 1);
      const dx = x[a] - x[b];
      const dy = y[a] - y[b];
      const l = Math.hypot(dx, dy) || 1;
      tx[i] = dx / l;
      ty[i] = dy / l;
      const d = this.at(i);
      const q = d / radius;
      const tail = clamp((d / this.length - 0.48) / 0.52, 0, 1);
      flat[i] = hood * smoothstep(3.4, 6, q) * smoothstep(11.5, 6.4, q);
      half[i] =
        (headWidth(q) + HOOD * flat[i]) *
        Math.pow(1 - Math.pow(tail, 1.55), 0.95) *
        lerp(0.6, 1, this.open[i]) *
        radius;
    }
  }
}

const rgba = (c: Rgb, a: number) =>
  `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a.toFixed(3)})`;

/** A frame riding on the spine. */
type Perch = {
  x: number;
  y: number;
  tx: number;
  ty: number;
  open: number;
  half: number;
  flat: number;
};

const perch = (s: Spine, d: number): Perch => {
  const u = clamp(s.ringAt(d), 0, RINGS - 1.001);
  const i = Math.floor(u);
  const f = u - i;
  const tx = lerp(s.tx[i], s.tx[i + 1], f);
  const ty = lerp(s.ty[i], s.ty[i + 1], f);
  const l = Math.hypot(tx, ty) || 1;
  return {
    x: lerp(s.x[i], s.x[i + 1], f),
    y: lerp(s.y[i], s.y[i + 1], f),
    tx: tx / l,
    ty: ty / l,
    open: lerp(s.open[i], s.open[i + 1], f),
    half: lerp(s.half[i], s.half[i + 1], f),
    flat: lerp(s.flat[i], s.flat[i + 1], f),
  };
};

/** scales round the whole body; about half of them face up */
const AROUND = 14;
const SPAN = (Math.PI * 2) / AROUND;
/** a scale's length over its width */
const STRETCH = 1.4;
/** scales from one diamond on the back to the next */
const DIAMOND = 12;
/** where the light comes from: up and to the left, and from above */
const LIGHT = [-0.52, -0.6, 0.61] as const;
/** ink strengths that get batched into one stroke */
const LEVELS = 8;

class Ink {
  private paths: (Path2D | null)[] = new Array(LEVELS).fill(null);

  /** the path to add a line of this strength to, or null if it is too faint */
  at(strength: number) {
    const level = Math.round(clamp(strength, 0, 1) * LEVELS) - 1;
    if (level < 0) return null;
    return (this.paths[level] ??= new Path2D());
  }

  flush(each: (path: Path2D, strength: number) => void) {
    this.paths.forEach((path, i) => path && each(path, (i + 1) / LEVELS));
    this.paths.fill(null);
  }
}

export const drawSerpent = (
  ctx: CanvasRenderingContext2D,
  s: Spine,
  stage: number,
  t: number,
  theme: Theme,
  strength: number,
) => {
  const R = s.radius;
  const ink = (a: number) => rgba(theme.ink, a * strength);
  const fine = clamp(R * 0.085, 0.6, 1);

  /** how much ink a bit of the body takes, from the way it faces */
  const shade = (tx: number, ty: number, angle: number) => {
    const across = Math.sin(angle);
    const lit = smoothstep(
      -0.45,
      0.95,
      across * (-ty * LIGHT[0] + tx * LIGHT[1]) + Math.cos(angle) * LIGHT[2],
    );
    return lerp(1 - lit * 0.86, 0.1 + lit * 0.9, theme.night);
  };
  /** a point in a perch's frame: `back` toward the tail, `side` to its right */
  const put = (p: Perch, back: number, side: number): [number, number] => [
    p.x - p.tx * back - p.ty * side,
    p.y - p.ty * back + p.tx * side,
  ];

  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // where each row of scales sits, and how long its scales are
  const rows: number[] = [];
  const pitch = (half: number, flat: number) =>
    STRETCH * SPAN * Math.max(0.26 * R, half - HOOD * R * flat);
  for (let d = 2.5 * R; d < s.length * 0.985; ) {
    rows.push(d);
    const u = Math.floor(s.ringAt(d));
    d += pitch(s.half[u], s.flat[u]);
  }

  // tail first, so that where the body crosses itself the head end is on top
  const lines = new Ink();
  const fills = new Ink();
  const STEP = 14;
  let row = rows.length - 1;
  for (let to = RINGS - 1; to > 0; to -= STEP) {
    const from = Math.max(0, to - STEP);
    let shown = 0;
    let whole = 1;
    for (let i = from; i <= to; i++) {
      shown = Math.max(shown, s.open[i]);
      whole = Math.min(whole, s.open[i]);
    }
    const near = s.at(from);
    if (shown < 0.02) {
      while (row >= 0 && rows[row] >= near) row--;
      continue;
    }

    // the page's colour underneath, so nothing shows through it
    const quad = (a: number, b: number, alpha: number) => {
      ctx.beginPath();
      for (let i = a; i <= b; i++) {
        ctx.lineTo(s.x[i] - s.ty[i] * s.half[i], s.y[i] + s.tx[i] * s.half[i]);
      }
      for (let i = b; i >= a; i--) {
        ctx.lineTo(s.x[i] + s.ty[i] * s.half[i], s.y[i] - s.tx[i] * s.half[i]);
      }
      ctx.closePath();
      ctx.fillStyle = rgba(theme.paper, 0.94 * alpha);
      ctx.fill();
      ctx.fillStyle = ink(0.07 * alpha);
      ctx.fill();
    };
    if (whole > 0.99) quad(from, to, 1);
    else for (let i = from; i < to; i++) quad(i, i + 1, (s.open[i] + s.open[i + 1]) / 2);

    // outline: faint along the body, firmer round the head
    for (const side of [-1, 1]) {
      for (let i = from; i < to; i++) {
        const tone = shade(s.tx[i], s.ty[i], (side * Math.PI) / 2);
        const face = 0.24 * smoothstep(7, 3, s.at(i) / R);
        const path = lines.at((0.24 + face + 0.5 * tone) * ((s.open[i] + s.open[i + 1]) / 2));
        if (!path) continue;
        path.moveTo(
          s.x[i] - s.ty[i] * s.half[i] * side,
          s.y[i] + s.tx[i] * s.half[i] * side,
        );
        path.lineTo(
          s.x[i + 1] - s.ty[i + 1] * s.half[i + 1] * side,
          s.y[i + 1] + s.tx[i + 1] * s.half[i + 1] * side,
        );
      }
    }

    // scales: staggered arches whose round edge points at the tail
    for (; row >= 0 && rows[row] >= near; row--) {
      const d = rows[row];
      const p = perch(s, d);
      if (p.open < 0.03) continue;
      const long = pitch(p.half, p.flat);
      const across = (angle: number) => {
        const a = clamp(angle, -Math.PI / 2, Math.PI / 2);
        return p.half * lerp(Math.sin(a), a / (Math.PI / 2), p.flat);
      };
      const emerge = p.open * lerp(0.6, 1, smoothstep(2.6, 5.5, d / R));
      const lag = (d / s.length) * 0.5;
      const marked = smoothstep(0.1 + lag, 0.5 + lag, stage) * (1 - p.flat);
      const off = row % 2 ? 0.5 : 0;
      const waist = Math.abs((row % DIAMOND) - (DIAMOND - 1) / 2) / (DIAMOND / 2);
      for (let j = -4; j <= 4; j++) {
        const angle = (j + off) * SPAN;
        if (Math.abs(angle) > 1.5) continue;
        const a = across(angle - SPAN / 2);
        const b = across(angle + SPAN / 2);
        const tone = shade(p.tx, p.ty, angle * (1 - 0.6 * p.flat)) * emerge;
        const inside = Math.abs(angle) / 1.25 + waist < 1 ? marked : 0;
        const arch = (path: Path2D | null) => {
          if (!path) return;
          path.moveTo(...put(p, 0, a));
          path.bezierCurveTo(...put(p, long * 1.3, a), ...put(p, long * 1.3, b), ...put(p, 0, b));
        };
        arch(lines.at(tone * lerp(0.85 - 0.35 * marked, 1, inside)));
        if (inside > 0.05) arch(fills.at(inside * lerp(0.45, 1, tone) * emerge));
      }
    }
    fills.flush((path, a) => {
      ctx.fillStyle = ink(0.42 * a);
      ctx.fill(path);
    });
    lines.flush((path, a) => {
      ctx.strokeStyle = ink(0.8 * a);
      ctx.lineWidth = fine;
      ctx.stroke(path);
    });
  }

  drawHead(ctx, s, stage, t, theme, ink, fine);
};

type InkOf = (alpha: number) => string;

const strokes = (ctx: CanvasRenderingContext2D, p: Perch, R: number) => {
  const put = (forward: number, side: number): [number, number] => [
    p.x + (p.tx * forward - p.ty * side) * R,
    p.y + (p.ty * forward + p.tx * side) * R,
  ];
  /** a curve through points given in body radii: ahead of the perch, and to one side */
  const curve = (side: number, pts: readonly (readonly [number, number])[]) => {
    const at = (i: number) => put(pts[i][0], pts[i][1] * side);
    ctx.beginPath();
    ctx.moveTo(...at(0));
    if (pts.length === 3) ctx.quadraticCurveTo(...at(1), ...at(2));
    else ctx.lineTo(...at(1));
    ctx.stroke();
  };
  return { put, curve };
};

const drawHead = (
  ctx: CanvasRenderingContext2D,
  s: Spine,
  stage: number,
  t: number,
  theme: Theme,
  ink: InkOf,
  fine: number,
) => {
  const R = s.radius;
  const horned = smoothstep(1.2, 2, stage);

  // a raised spine down the back
  if (horned > 0.02) {
    for (let d = 5.2 * R; d < s.length * 0.9; ) {
      const p = perch(s, d);
      const lag = (d / s.length) * 0.5;
      const grown = smoothstep(1.1 + lag, 1.5 + lag, stage) * p.open * (1 - p.flat);
      const size = Math.min(1, p.half / R);
      if (grown > 0.05) {
        const { put } = strokes(ctx, p, R * size);
        ctx.beginPath();
        ctx.moveTo(...put(0.25, 0.2));
        ctx.lineTo(...put(-1.15, 0));
        ctx.lineTo(...put(0.25, -0.2));
        ctx.closePath();
        ctx.fillStyle = ink(0.5 * grown);
        ctx.fill();
      }
      d += 1.45 * R * Math.max(0.4, size);
    }
  }

  // the mark a cobra wears on its hood
  if (s.hood > 0.02) {
    const p = perch(s, 6.6 * R);
    const hood = strokes(ctx, p, R);
    ctx.strokeStyle = ink(0.6 * s.hood * p.open);
    ctx.lineWidth = fine * 1.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(...hood.put(0.4, 0.8 * side), 0.32 * R, 0, Math.PI * 2);
      ctx.stroke();
      hood.curve(side, [
        [0.1, 0.7],
        [-1.3, 0.56],
        [-1.3, 0],
      ]);
    }
  }

  const nose = perch(s, 0.2 * R);
  const skull = perch(s, 2 * R);
  if (skull.open < 0.03) return;
  const head = strokes(ctx, skull, R);
  const seen = skull.open;

  // brows, running back from the snout and past the eyes
  ctx.lineWidth = fine;
  ctx.strokeStyle = ink(0.75 * seen);
  for (const side of [-1, 1]) {
    head.curve(side, [
      [1.35, 0.2],
      [0.6, 0.62],
      [-0.9, 0.66],
    ]);
    // nostrils
    ctx.fillStyle = ink(0.7 * seen);
    ctx.beginPath();
    ctx.arc(...head.put(1.58, 0.2 * side), 0.075 * R, 0, Math.PI * 2);
    ctx.fill();
  }

  // eyes, set at the edge of the head
  for (const side of [-1, 1]) {
    const [x, y] = head.put(0.42, 0.7 * side);
    const turn = Math.atan2(skull.ty, skull.tx) + side * -0.24;
    ctx.beginPath();
    ctx.ellipse(x, y, 0.36 * R, 0.17 * R, turn, 0, Math.PI * 2);
    ctx.fillStyle = rgba(theme.eye, 0.95 * seen);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y, 0.09 * R, 0.15 * R, turn, 0, Math.PI * 2);
    ctx.fillStyle = rgba(theme.paper, 0.85 * seen);
    ctx.fill();
  }

  // horns over the eyes, swept back
  if (horned > 0.02) {
    ctx.fillStyle = ink(0.8 * horned * seen);
    for (const side of [-1, 1]) {
      const at = (forward: number, out: number) => head.put(0.2 + forward * horned, out * side);
      ctx.beginPath();
      ctx.moveTo(...at(0.3, 0.5));
      ctx.quadraticCurveTo(...at(-0.7, 0.86), ...at(-1.75, 1.5));
      ctx.quadraticCurveTo(...at(-0.9, 0.62), ...at(-0.25, 0.3));
      ctx.closePath();
      ctx.fill();
    }
  }

  // a quick double flick of the tongue every few seconds
  const beat = t % 5.2;
  const out = Math.max(
    smoothstep(0, 0.1, beat) * smoothstep(0.27, 0.17, beat),
    smoothstep(0.32, 0.42, beat) * smoothstep(0.64, 0.5, beat),
  );
  if (out > 0.03 && nose.open > 0.9) {
    const tip = strokes(ctx, nose, R);
    ctx.strokeStyle = ink(0.7);
    ctx.lineWidth = fine * 0.9;
    const l = 1.5 * out;
    tip.curve(1, [[0.15, 0], [l, 0]]);
    for (const side of [-1, 1]) {
      tip.curve(side, [[l, 0], [l + 0.35 * out, 0.06], [l + 0.75 * out, 0.36 * out]]);
    }
  }
};

/*
  What turns the snake into a dragon: legs, mane, whiskers, antlers and a
  dragon's face. Measurements are in body radii.
*/

import type { Hair } from "./hair";
import { grown, lerp, smoothstep, type Perch, type Spine } from "./spine";

type Four = readonly [number, number, number, number];
type Point = readonly [number, number];

/** What to draw with; `ink` and `paper` make the theme's colours at a given strength. */
export type Pen = {
  ctx: CanvasRenderingContext2D;
  /** width of a fine line, px */
  fine: number;
  ink: (alpha: number) => string;
  paper: (alpha: number) => string;
};

/** Carries a path on through points, smoothly, ending exactly at the last. */
const sweep = (path: Path2D, points: readonly Point[]) => {
  for (let i = 0; i < points.length - 2; i++) {
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  path.quadraticCurveTo(...points[points.length - 2], ...points[points.length - 1]);
};

/** A shape along a line of points, `wide(u)` px to each side, pointed at the tip and rounded at the root. */
const blade = (line: readonly Point[], wide: (u: number) => number) => {
  const last = line.length - 1;
  const edge = (k: number, side: number, back = 0): Point => {
    const [ax, ay] = line[Math.max(0, k - 1)];
    const [bx, by] = line[Math.min(last, k + 1)];
    const l = Math.hypot(bx - ax, by - ay) || 1;
    const w = (wide(k / last) * side) / l;
    return [
      line[k][0] - (by - ay) * w - ((bx - ax) / l) * back,
      line[k][1] + (bx - ax) * w - ((by - ay) / l) * back,
    ];
  };
  const root = edge(0, 0, wide(0) * 0.9);
  const path = new Path2D();
  path.moveTo(...root);
  const there: Point[] = [edge(0, 0.9, wide(0) * 0.7)];
  const back: Point[] = [edge(0, -0.9, wide(0) * 0.7)];
  for (let k = 1; k < last; k++) {
    there.push(edge(k, 1));
    back.unshift(edge(k, -1));
  }
  sweep(path, [...there, line[last]]);
  sweep(path, [...back, root]);
  path.closePath();
  return path;
};

const solid = ({ ctx, ink, paper, fine }: Pen, path: Path2D, seen: number, wash: number, line: number) => {
  ctx.fillStyle = paper(0.92 * seen);
  ctx.fill(path);
  ctx.fillStyle = ink(wash * seen);
  ctx.fill(path);
  ctx.strokeStyle = ink(line * seen);
  ctx.lineWidth = fine;
  ctx.stroke(path);
};

/** Points in a perch's frame: how far ahead, and how far out to the given hand. */
const frame = (p: Perch, R: number, hand: number) => (ahead: number, out: number): Point => [
  p.x + (p.tx * ahead - p.ty * out * hand) * R,
  p.y + (p.ty * ahead + p.tx * out * hand) * R,
];

// ---------------------------------------------------------------- legs

type Leg = {
  /** how far down the body, 0..1 */
  at: number;
  size: Four;
  upper: number;
  lower: number;
  /** angles from straight ahead, toward its own side */
  hip: number;
  knee: number;
  foot: number;
  beat: number;
};

export const LEGS: readonly Leg[] = [
  { at: 0.235, size: [0, 0.6, 0.95, 1], upper: 2.5, lower: 2, hip: 2.05, knee: 0.8, foot: 0.45, beat: 0 },
  { at: 0.6, size: [0, 0, 0.88, 0.95], upper: 2.4, lower: 2.2, hip: 1.45, knee: 2.6, foot: 2.25, beat: 2 },
];

export const drawLeg = (pen: Pen, s: Spine, leg: Leg, stage: number, t: number) => {
  const size = grown(stage, leg.size);
  const p = s.perch(leg.at * s.length);
  if (size < 0.05 || p.open < 0.05) return;
  const { ctx, ink, fine } = pen;
  const R = s.radius * size;
  const seen = p.open;
  for (const hand of [-1, 1]) {
    const put = frame(p, 1, hand);
    // a slow paddling stroke, left and right in turn
    const beat = t * 1.5 + leg.beat + hand * 1.2;
    const hip = leg.hip + 0.26 * Math.sin(beat);
    const knee = leg.knee + 0.34 * Math.sin(beat - 0.9);
    const foot = leg.foot + 0.4 * Math.sin(beat - 1.6);
    const at = (from: Point, angle: number, by: number): Point => [
      from[0] + Math.cos(angle) * by,
      from[1] + Math.sin(angle) * by,
    ];
    const shoulder: Point = [0, p.half * 0.55];
    const elbow = at(shoulder, hip, leg.upper * R);
    const wrist = at(elbow, knee, leg.lower * R);
    const limb: Point[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const a = [lerp(shoulder[0], elbow[0], u), lerp(shoulder[1], elbow[1], u)];
      const b = [lerp(elbow[0], wrist[0], u), lerp(elbow[1], wrist[1], u)];
      limb.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u)]);
    }
    const place = (line: readonly Point[]) => line.map(([a, o]) => put(a, o));

    // hair streaming from the elbow
    const bend = limb[4];
    for (const [turn, long] of [[0.35, 2], [-0.05, 1.5]] as const) {
      const away = Math.PI - turn + 0.2 * Math.sin(beat * 0.8 + turn * 9);
      const lock = [0, 1, 2, 3, 4].map((k) => at(bend, away + k * 0.09, (k / 4) * long * R));
      solid(pen, blade(place(lock), (u) => 0.26 * R * (0.6 + u) * Math.pow(1 - u, 0.9)), seen, 0.1, 0.5);
    }

    // toes: three ahead and one behind, each ending in a claw
    for (const [turn, long] of [[2.6, 1], [-0.72, 1.5], [0, 1.75], [0.72, 1.5]] as const) {
      const toe = [0, 1, 2, 3, 4, 5].map((k) =>
        at(wrist, foot + turn - Math.sign(turn) * k * k * 0.022, (k / 5) * long * R),
      );
      solid(pen, blade(place(toe), (u) => R * 0.17 * Math.pow(1 - u, 0.6)), seen, 0.12, 0.62);
      ctx.fillStyle = ink(0.75 * seen);
      ctx.fill(blade(place(toe.slice(3)), (u) => R * 0.1 * (1 - u)));
    }
    const path = blade(place([...limb, at(wrist, knee, 0.35 * R)]), (u) => R * lerp(0.66, 0.17, Math.pow(u, 0.7)));
    solid(pen, path, seen, 0.09, 0.66);
    // a few scales on the thigh
    ctx.strokeStyle = ink(0.42 * seen);
    ctx.lineWidth = fine * 0.85;
    ctx.beginPath();
    for (let k = 1; k < 6; k++) {
      const [ax, ay] = limb[k];
      const [bx, by] = limb[k + 1];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const nx = (-(by - ay) / l) * R * lerp(0.36, 0.14, k / 6);
      const ny = ((bx - ax) / l) * R * lerp(0.36, 0.14, k / 6);
      ctx.moveTo(...put(ax + nx, ay + ny));
      ctx.quadraticCurveTo(...put(bx + (bx - ax) * 0.4, by + (by - ay) * 0.4), ...put(ax - nx, ay - ny));
    }
    ctx.stroke();
  }
};

// ---------------------------------------------------------------- hair

export const drawHair = (pen: Pen, s: Spine, hair: Hair, part: "plume" | "mane" | "whiskers") => {
  const { ctx, ink, fine } = pen;
  const R = s.radius;
  for (const strand of hair.strands) {
    const { style, x, y, length, open } = strand;
    const its = style.wide === 0 ? "whiskers" : style.at < 0 ? "plume" : "mane";
    if (its !== part || length < R * 0.3 || open < 0.05) continue;
    const line: Point[] = Array.from(x, (px, k) => [px, y[k]]);
    if (part === "whiskers") {
      ctx.fillStyle = ink(0.8 * open);
      ctx.fill(blade(line, (u) => fine * lerp(0.95, 0.3, u)));
      continue;
    }
    const wide = style.wide * R * Math.min(1, length / (2 * R));
    const path = blade(line, (u) => wide * (0.62 + 1.1 * u) * Math.pow(1 - u, 0.85));
    solid(pen, path, open, 0.12, 0.62);
    // a hair or two inside it
    const inner = new Path2D();
    inner.moveTo(...line[0]);
    sweep(inner, line.slice(1, -1));
    ctx.strokeStyle = ink(0.34 * open);
    ctx.lineWidth = fine * 0.8;
    ctx.stroke(inner);
  }
};

// ---------------------------------------------------------------- head

const ANTLER: Four = [0, 0.42, 0.85, 1];
/** lines from root to tip: how far behind the snout, and how far out */
const BEAM: readonly Point[] = [[3.0, 0.3], [3.9, 0.56], [5.0, 1.02], [6.2, 1.44], [7.4, 1.5], [8.5, 1.2]];
const TINES: readonly (readonly Point[])[] = [
  [[3.7, 0.5], [3.75, 0.95], [3.55, 1.4], [3.2, 1.72]],
  [[4.9, 0.98], [5.35, 1.5], [5.95, 1.92], [6.7, 2.12]],
  [[6.4, 1.46], [7.0, 1.95], [7.75, 2.25], [8.6, 2.3]],
];

export const drawHead = (pen: Pen, s: Spine, stage: number, t: number) => {
  const { ctx, ink, paper, fine } = pen;
  const R = s.radius;
  const nose = s.perch(0.2 * R);
  const skull = s.perch(2 * R);
  if (skull.open < 0.03) return;
  const seen = skull.open;
  const face = s.face;
  const plain = 1 - face;
  /** a point behind the snout, and out to one side */
  const put = (behind: number, out: number, hand: number) => frame(skull, R, hand)(2 - behind, out);
  const line = (points: readonly Point[], hand: number) => {
    const path = new Path2D();
    const at = points.map(([b, o]) => put(b, o, hand));
    path.moveTo(...at[0]);
    if (at.length === 2) path.lineTo(...at[1]);
    else sweep(path, at.slice(1));
    ctx.stroke(path);
  };
  const dot = (behind: number, out: number, hand: number, r: number) => {
    ctx.beginPath();
    ctx.arc(...put(behind, out, hand), r * R, 0, Math.PI * 2);
  };

  ctx.lineWidth = fine;
  for (const hand of [-1, 1]) {
    // a snake's face: brows that run back from the snout and past the eyes
    if (plain > 0.02) {
      ctx.strokeStyle = ink(0.75 * seen * plain);
      line([[0.65, 0.2], [1.4, 0.62], [2.9, 0.66]], hand);
      ctx.fillStyle = ink(0.7 * seen * plain);
      dot(0.42, 0.2, hand, 0.075);
      ctx.fill();
    }
    // a dragon's: flared nostrils, a wrinkled muzzle, a heavy jaw
    if (face > 0.02) {
      ctx.strokeStyle = ink(0.8 * seen * face);
      dot(0.34, 0.27, hand, 0.13);
      ctx.stroke();
      line([[0.62, 0.16], [1.2, 0.2], [1.75, 0.3], [2.05, 0.52]], hand);
      ctx.strokeStyle = ink(0.5 * seen * face);
      line([[2.0, 0.12], [2.7, 0.2], [3.5, 0.3]], hand);
      line([[2.85, 0.86], [3.2, 0.66], [3.75, 0.62], [4.1, 0.78]], hand);
      for (const b of [0.85, 1.15, 1.45]) line([[b, 0], [b + 0.02, 0.12], [b + 0.12, 0.24]], hand);
    }
  }

  // eyes, in the same ink as the rest
  const behind = lerp(1.58, 2.28, face);
  const out = lerp(0.7, 0.6, face);
  for (const hand of [-1, 1]) {
    const [x, y] = put(behind, out, hand);
    const turn = Math.atan2(skull.ty, skull.tx) + hand * lerp(-0.24, -0.42, face);
    ctx.beginPath();
    ctx.ellipse(x, y, lerp(0.3, 0.27, face) * R, lerp(0.15, 0.14, face) * R, turn, 0, Math.PI * 2);
    ctx.fillStyle = ink(1.1 * seen);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y, 0.07 * R, 0.12 * R, turn, 0, Math.PI * 2);
    ctx.fillStyle = paper(0.85 * seen);
    ctx.fill();
  }

  // bushy brows
  if (face > 0.05) {
    for (const hand of [-1, 1]) {
      for (const lift of [0, 0.22]) {
        const brow = ([[1.85, 0.36], [2.2, 0.62 + lift], [2.7, 0.84 + lift], [3.35, 0.9 + lift * 1.7]] as const).map(
          ([b, o]) => put(lerp(1.85, b, face), lerp(0.36, o, face), hand),
        );
        const path = blade(brow, (u) => 0.13 * R * face * (0.7 + u) * (1 - u));
        solid(pen, path, seen, 0.5, 0.7);
      }
    }
  }

  // antlers, from buds to a full rack
  const antler = grown(stage, ANTLER);
  if (antler > 0.03) {
    for (const hand of [-1, 1]) {
      const root = BEAM[0];
      const grow = ([b, o]: Point): Point =>
        put(root[0] + (b - root[0]) * antler, root[1] + (o - root[1]) * antler, hand);
      const thick = R * lerp(0.6, 1, antler);
      TINES.forEach((tine, i) => {
        const its = smoothstep(0.3 + i * 0.12, 0.75 + i * 0.08, antler);
        if (its < 0.05) return;
        const [b0, o0] = tine[0];
        const path = blade(
          tine.map(([b, o]) => grow([b0 + (b - b0) * its, o0 + (o - o0) * its])),
          (u) => thick * 0.14 * (1 - u * 0.85),
        );
        solid(pen, path, seen, 0.46, 0.8);
      });
      solid(pen, blade(BEAM.map(grow), (u) => thick * lerp(0.19, 0.05, u)), seen, 0.46, 0.8);
    }
  }

  // a snake's tongue: a quick double flick every few seconds
  const beat = t % 5.2;
  const flick =
    smoothstep(2, 1.2, stage) *
    Math.max(
      smoothstep(0, 0.1, beat) * smoothstep(0.27, 0.17, beat),
      smoothstep(0.32, 0.42, beat) * smoothstep(0.64, 0.5, beat),
    );
  if (flick > 0.03 && nose.open > 0.9) {
    ctx.strokeStyle = ink(0.7);
    ctx.lineWidth = fine * 0.9;
    const tip = -1.3 * flick;
    line([[0, 0], [tip, 0]], 1);
    for (const hand of [-1, 1]) line([[tip, 0], [tip - 0.35 * flick, 0.06], [tip - 0.75 * flick, 0.36 * flick]], hand);
  }
};

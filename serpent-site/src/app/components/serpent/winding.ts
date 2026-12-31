/* The winding line a snake moves in, and how such a line goes under and comes up again. */

import { between, clamp, lerp, TAU } from "./math";
import { STEP, type Line } from "./way";

export type Wind = {
  /** where it starts, px, and which way it goes from there, radians */
  x: number;
  y: number;
  heading: number;
  /** px */
  length: number;
  /** how much it turns in all, radians */
  bend: number;
  /** how far its heading swings to either side, radians, and px from swing to swing */
  swing: number;
  wave: number;
  phase: number;
};

/** A river's line: its heading swings evenly from side to side, never quite the same twice. */
export const wind = ({ x, y, heading, length, bend, swing, wave, phase }: Wind): Line => {
  const line: Line = { x: [x], y: [y], lift: [0] };
  const count = Math.ceil(length / STEP);
  for (let i = 1; i <= count; i++) {
    const s = (i - 0.5) * STEP;
    const way =
      heading + bend * (s / length) +
      swing * (0.84 * Math.sin((s / wave) * TAU + phase) + 0.3 * Math.sin((s / wave) * TAU * 0.56 + phase * 2.3));
    x += Math.cos(way) * STEP;
    y += Math.sin(way) * STEP;
    line.x.push(x);
    line.y.push(y);
    line.lift.push(0);
  }
  return line;
};

/** a stretch of a line where it is up, from one of its points to another */
export type Hump = { from: number; to: number };

/**
 * Finds where a line can be up.
 * @param open whether there is room at each of its points
 * @param short px that are too short to come up for
 * @param long px after which it goes under again
 */
export const humps = (open: readonly boolean[], short: number, long: readonly [number, number], dip: readonly [number, number]) => {
  const found: Hump[] = [];
  let i = 0;
  while (i < open.length) {
    if (!open[i]) {
      i++;
      continue;
    }
    let end = i;
    while (end + 1 < open.length && open[end + 1]) end++;
    let from = i;
    while ((end - from) * STEP >= short) {
      let to = Math.min(end, from + Math.round(between(...long) / STEP));
      const gap = Math.round(between(...dip) / STEP);
      // what is left has to be worth another one
      if ((end - to - gap) * STEP < short) to = Math.min(end, from + Math.round((long[1] * 1.25) / STEP));
      found.push({ from, to });
      from = to + gap;
    }
    i = end + 1;
  }
  return found;
};

/** Lifts a line out of the surface at its humps, and puts the rest of it under. */
export const raise = (line: Line, ups: readonly Hump[], tall: number, deep: number) => {
  const { lift } = line;
  const n = lift.length;
  for (let i = 0; i < n; i++) {
    let best = -deep;
    for (const { from, to } of ups) {
      const half = (to - from) / 2;
      const u = (i - (from + to) / 2) / half;
      const px = half * STEP;
      const top = tall * clamp(px / 150, 0.5, 1.15);
      // round on top, and straight on down once it is under
      const steep = (top * Math.PI) / 2 / half;
      const it = Math.abs(u) < 1 ? top * Math.cos((u * Math.PI) / 2) : -steep * (Math.abs(u) - 1) * half;
      best = Math.max(best, it);
    }
    lift[i] = best;
  }
  // no corner where two of them meet
  for (let round = 0; round < 6; round++) {
    let was = lift[0];
    for (let i = 1; i < n - 1; i++) {
      const it = lift[i];
      lift[i] = (was + it * 2 + lift[i + 1]) / 4;
      was = it;
    }
  }
  return line;
};

/** The part of a line from one point to another. */
export const cut = ({ x, y, lift }: Line, from: number, to: number): Line => ({
  x: x.slice(from, to + 1),
  y: y.slice(from, to + 1),
  lift: lift.slice(from, to + 1),
});


/** A place to go past, px, and how far above the surface to be there. */
export type Mark = readonly [x: number, y: number, lift: number];

/** A smooth line past a row of marks: near all of them, with no corners. */
export const past = (marks: readonly Mark[]): Line => {
  const n = marks.length;
  const at = (i: number) => marks[clamp(i, 0, n - 1)];
  const line: Line = { x: [], y: [], lift: [] };
  let [px, py, pz] = marks[0];
  /** px from the last point to here */
  let since = STEP;
  for (let i = 0; i <= n; i++) {
    const a = at(i - 2);
    const b = at(i - 1);
    const c = at(i);
    const d = at(i + 1);
    const steps = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 5));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      const wa = (u * u * u) / 6;
      const wb = (3 * t * t * t - 6 * t * t + 4) / 6;
      const wc = (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6;
      const wd = (t * t * t) / 6;
      const x = a[0] * wa + b[0] * wb + c[0] * wc + d[0] * wd;
      const y = a[1] * wa + b[1] * wb + c[1] * wc + d[1] * wd;
      const z = a[2] * wa + b[2] * wb + c[2] * wc + d[2] * wd;
      const far = Math.hypot(x - px, y - py);
      // points STEP px apart
      while (since + far >= STEP) {
        const share = far > 0 ? clamp((STEP - since) / far, 0, 1) : 0;
        line.x.push(lerp(px, x, share));
        line.y.push(lerp(py, y, share));
        line.lift.push(lerp(pz, z, share));
        since -= STEP;
      }
      since += far;
      px = x;
      py = y;
      pz = z;
    }
  }
  return line;
};

/** How sharply a line bends at one of its points, radians per px. */
export const bendAt = ({ x, y }: Line, i: number) => {
  const k = clamp(i, 3, x.length - 4);
  const turn = Math.atan2(y[k + 3] - y[k], x[k + 3] - x[k]) - Math.atan2(y[k] - y[k - 3], x[k] - x[k - 3]);
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) / (3 * STEP);
};

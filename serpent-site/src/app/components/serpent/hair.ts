/*
  Whiskers, mane and the plume on the tail: strands that hang on by the root
  and trail behind through the air.
*/

import { grown, type Spine } from "./spine";

type Four = readonly [number, number, number, number];

type Style = {
  /** where it grows: behind the snout, or ahead of the tail tip if negative; body radii */
  at: number;
  /** how far to the side, body radii */
  side: number;
  /** which way it would lie: 0 = straight back, positive = outward; radians */
  lean: number;
  /** body radii, by page */
  long: Four;
  /** half its width at the root, body radii; 0 for a whisker */
  wide: number;
  points: number;
  /** how firmly it holds its own shape, 1/s */
  firm: number;
};

const EVERY: readonly (Style & { pair: boolean })[] = [
  { at: 0.5, side: 0.42, lean: 1.75, long: [0, 5, 8.5, 10], wide: 0, points: 14, firm: 2, pair: true },
  // the tail's plume
  { at: -1.7, side: 0.1, lean: 0.62, long: [0, 1, 3, 3.6], wide: 0.3, points: 6, firm: 5, pair: true },
  { at: -1.4, side: 0.06, lean: 0.3, long: [0, 1.6, 4, 4.8], wide: 0.34, points: 6, firm: 4, pair: true },
  { at: -1.1, side: 0, lean: 0, long: [0, 2, 4.8, 5.8], wide: 0.34, points: 7, firm: 3, pair: false },
  // the mane, from the shoulders up, so that each lock lies over the last
  { at: 7.6, side: 0.4, lean: 0.4, long: [0, 0, 2.2, 2.7], wide: 0.34, points: 6, firm: 5, pair: true },
  { at: 6.5, side: 0.46, lean: 0.46, long: [0, 0.6, 3, 3.5], wide: 0.38, points: 6, firm: 5, pair: true },
  { at: 5.5, side: 0.5, lean: 0.55, long: [0, 1, 3.5, 4.1], wide: 0.42, points: 7, firm: 5, pair: true },
  { at: 4.7, side: 0.56, lean: 0.75, long: [0, 1.4, 3.6, 4.1], wide: 0.42, points: 7, firm: 5, pair: true },
  { at: 4.1, side: 0.74, lean: 1.0, long: [0, 1.4, 3, 3.4], wide: 0.36, points: 6, firm: 6, pair: true },
  { at: 3.5, side: 0.86, lean: 1.2, long: [0, 0.9, 2, 2.3], wide: 0.28, points: 5, firm: 8, pair: true },
];

export class Strand {
  readonly x: Float32Array;
  readonly y: Float32Array;
  /** px; too short to see when small */
  length = 0;
  /** how much of its root shows, 0..1 */
  open = 0;

  constructor(
    readonly style: Style,
    /** 1 or -1 */
    readonly hand: number,
    private readonly phase: number,
  ) {
    this.x = new Float32Array(style.points);
    this.y = new Float32Array(style.points);
  }

  /** @param dt seconds, or Infinity to lie just as it grows */
  step(spine: Spine, stage: number, t: number, dt: number) {
    const { style, hand, x, y } = this;
    const R = spine.radius;
    const d = style.at < 0 ? spine.length + style.at * R : style.at * R;
    const root = spine.perch(d);
    this.open = root.open;
    this.length = grown(stage, style.long) * R;
    x[0] = root.x - root.ty * style.side * hand * R;
    y[0] = root.y + root.tx * style.side * hand * R;
    const last = style.points - 1;
    const seg = Math.max(0.01, this.length / last);
    const back = Math.atan2(-root.ty, -root.tx);
    for (let k = 1; k <= last; k++) {
      const u = k / last;
      // firmest at the root
      const stiff = 1 - Math.exp(-dt * style.firm * (1 + 9 * Math.pow(1 - u, 3)));
      const sway = Math.sin(t * 2.4 - u * 4.4 + this.phase) * (0.12 + 0.3 * u);
      const a = back - hand * style.lean * (1 - 0.72 * u) + sway;
      let dx = x[k] - x[k - 1];
      let dy = y[k] - y[k - 1];
      const l = Math.hypot(dx, dy) || 1;
      dx = (dx / l) * (1 - stiff) + Math.cos(a) * stiff;
      dy = (dy / l) * (1 - stiff) + Math.sin(a) * stiff;
      const m = Math.hypot(dx, dy) || 1;
      x[k] = x[k - 1] + (dx / m) * seg;
      y[k] = y[k - 1] + (dy / m) * seg;
    }
  }
}

export class Hair {
  readonly strands: Strand[] = EVERY.flatMap(({ pair, ...style }, i) =>
    pair ? [new Strand(style, 1, i * 1.7), new Strand(style, -1, i * 1.7 + 0.9)] : [new Strand(style, 1, i)],
  );
  private loose = false;

  /** Lets it fall into place at once, for when the head has jumped. */
  settle() {
    this.loose = false;
  }

  step(spine: Spine, stage: number, dt: number, t: number) {
    for (const s of this.strands) s.step(spine, stage, t, this.loose ? dt : Infinity);
    this.loose = true;
  }

  /** Moves with the scenery while the page scrolls. */
  carry(dy: number) {
    for (const { y } of this.strands) for (let k = 0; k < y.length; k++) y[k] += dy;
  }
}

/*
  A way that it takes, from where its head comes up to where its tail has gone.
  The head goes first and all of the body follows in the very same line, over
  and under whatever is there.
*/

import { widthAt, type Figure } from "./figure";
import { clamp, lerp, smoothstep } from "./math";
import type { Quiet } from "./quiet";
import {
  ALONG, FLARE, LIFT, REACH, RING, SEEN, SHADE, SHEET, SLOPE, SOFT, TX, TY, WIDE, X, Y,
} from "./skin";

/** px over which it fades where a way starts and ends */
const ENDS = 44;
/** how much of it is left where there is text in front of it, 0..1 */
const BEHIND_TEXT = 0.4;
/** px between the points of a line */
export const STEP = 6;
/** px between cross-sections, behind the head */
const APART = 7;
/** the nearer it is the bigger it looks; at this many px it would be twice as big */
const CLOSE = 300;

/** Points along a way, STEP px apart. */
export type Line = {
  x: number[];
  y: number[];
  /** px above the surface, or below it */
  lift: number[];
};

export type Look = {
  /** how solid the surface is, 0 where there is nothing but air */
  sheet: number;
  /** px over which it melts into the surface */
  soft: number;
  /** how much of a shadow it throws, 0..1 */
  shade: number;
};

/**
 * How far what it starts at has moved, px, and what it ends at, and how
 * visible the place is, 0..1.
 */
export type Moved = () => { from: readonly [number, number]; to: readonly [number, number]; seen: number };

/** where the cross-sections of its head are, in half-widths from the snout */
const HEAD = [
  0, 0.03, 0.08, 0.15, 0.24, 0.35, 0.5,
  ...Array.from({ length: 44 }, (_, i) => 0.7 + i * 0.24),
];

export class Way {
  /** px it had gone when its head set out on this way */
  from = 0;
  /** px along it, uphill and downhill */
  readonly length: number;
  /** its cross-sections by now, from the front */
  rings = new Float32Array(0);
  count = 0;

  private readonly at: Float32Array;
  /** how well it may show at each point, 0..1 */
  private readonly clear: Float32Array;

  constructor(
    readonly line: Line,
    readonly look: Look,
    readonly figure: Figure,
    readonly moved: Moved,
  ) {
    const { x, y, lift } = line;
    const at = (this.at = new Float32Array(x.length));
    for (let i = 1; i < x.length; i++) {
      at[i] = at[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1], lift[i] - lift[i - 1]);
    }
    this.length = at[x.length - 1];
    this.clear = new Float32Array(x.length).fill(1);
  }

  /**
   * Fades it wherever there is text in front of it.
   * @param share how much of the way there it gets, 0..1
   */
  heed(quiet: Quiet, share: number) {
    const { clear } = this;
    const { x, y } = this.line;
    const { from, to } = this.moved();
    for (let i = 0; i < clear.length; i += 2) {
      const on = i / clear.length;
      const room = quiet.text(x[i] + lerp(from[0], to[0], on), y[i] + lerp(from[1], to[1], on));
      const goal = lerp(BEHIND_TEXT, 1, smoothstep(2, 22, room));
      clear[i] += (goal - clear[i]) * share;
      if (i + 1 < clear.length) clear[i + 1] = clear[i];
    }
  }

  /** @param gone px that its head has gone since the start */
  place(gone: number) {
    const { at, clear, look, figure } = this;
    const { x, y, lift } = this.line;
    const { radius, length } = figure;
    const last = x.length - 1;
    const head = gone - this.from;
    const { from, to, seen } = this.moved();
    const most = (HEAD.length + Math.ceil(length / APART) + 3) * RING;
    if (this.rings.length < most) this.rings = new Float32Array(most);
    const { rings } = this;
    let k = 0;
    let i = last - 1;
    const put = (along: number) => {
      const s = clamp(head - along, 0, this.length);
      while (i > 0 && at[i] > s) i--;
      const t = clamp((s - at[i]) / (at[i + 1] - at[i]), 0, 1);
      const a = Math.max(0, i - 1);
      const b = Math.min(last, i + 2);
      // which way it runs, turning evenly from point to point
      let tx = (x[i + 1] - x[a]) * (1 - t) + (x[b] - x[i]) * t;
      let ty = (y[i + 1] - y[a]) * (1 - t) + (y[b] - y[i]) * t;
      const l = Math.hypot(tx, ty) || 1;
      tx /= l;
      ty /= l;
      const up = lift[i] + (lift[i + 1] - lift[i]) * t;
      const near = 1 + clamp(up, -40, 120) / CLOSE;
      const wide = widthAt(figure, along);
      const on = smoothstep(0.15, 0.75, (i + t) / last);
      rings[k + X] = x[i] + (x[i + 1] - x[i]) * t + from[0] + (to[0] - from[0]) * on;
      rings[k + Y] = y[i] + (y[i + 1] - y[i]) * t + from[1] + (to[1] - from[1]) * on;
      rings[k + LIFT] = up;
      rings[k + WIDE] = wide * near;
      rings[k + TX] = tx;
      rings[k + TY] = ty;
      rings[k + SLOPE] = (lift[i + 1] - lift[i]) / Math.max(1, Math.hypot(x[i + 1] - x[i], y[i + 1] - y[i]));
      rings[k + ALONG] = along;
      rings[k + REACH] = along < radius * 11 ? radius * 3.4 * near : wide * near + 2;
      rings[k + FLARE] = (widthAt(figure, along + 1) - widthAt(figure, Math.max(0, along - 1))) / (along < 1 ? 1 + along : 2);
      // what it comes out from behind could be gone by now
      const ends = smoothstep(0, ENDS, s) * smoothstep(0, ENDS, this.length - s);
      const shown = seen * ends * (clear[i] + (clear[i + 1] - clear[i]) * t);
      rings[k + SEEN] = shown;
      rings[k + SHEET] = look.sheet;
      rings[k + SOFT] = look.soft;
      rings[k + SHADE] = look.shade * shown * smoothstep(0, 1, along / radius);
      k += RING;
    };
    // from its head, or from where the way ends, back to its tail or where the way began
    const first = Math.max(0, head - this.length);
    const end = Math.min(length, head);
    if (end > first) {
      if (first > 0) put(first);
      for (const h of HEAD) {
        const along = h * radius;
        if (along > first || (along === 0 && first === 0)) if (along < end) put(along);
      }
      const back = HEAD[HEAD.length - 1] * radius;
      for (let along = back + APART; along < end; along += APART) if (along > first) put(along);
      put(end);
    }
    this.count = k / RING;
  }

  /** whether its tail has gone by */
  done(gone: number) {
    return gone - this.from > this.length + this.figure.length;
  }
}

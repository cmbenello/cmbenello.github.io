/*
  The creature seen from directly above, drawn in ink on a 2D canvas: rows of
  overlapping scales wrapped round the body and lit from one side, and
  whatever else it has grown by then: a ridge, legs, a mane, antlers.
*/

import { drawHead, drawHair, drawLeg, LEGS, type Pen } from "./dragon";
import type { Hair } from "./hair";
import { RINGS, clamp, grown, lerp, smoothstep, type Perch, type Spine } from "./spine";
import type { Rgb, Theme } from "./theme";

const rgba = (c: Rgb, a: number) =>
  `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a.toFixed(3)})`;

/** scales round the whole body; about half of them face up */
const AROUND = 14;
const SPAN = (Math.PI * 2) / AROUND;
/** a scale's length over its width */
const STRETCH = 1.4;
/** scales from one diamond on the back to the next */
const DIAMOND = 12;
/** how dark the diamonds are, and how tall the ridge is, by page */
const MARKED = [0, 0.8, 0.25, 0.1] as const;
const RIDGE = [0, 0.5, 0.9, 1] as const;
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
  hair: Hair,
  stage: number,
  t: number,
  theme: Theme,
  strength: number,
) => {
  const R = s.radius;
  const pen: Pen = {
    ctx,
    fine: clamp(R * 0.085, 0.6, 1.05),
    ink: (a) => rgba(theme.ink, a * strength),
    paper: (a) => rgba(theme.paper, a),
  };
  const { ink, paper, fine } = pen;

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
  const pitch = (half: number) => STRETCH * SPAN * Math.max(0.26 * R, half);
  for (let d = lerp(2.5, 4.4, s.face) * R; d < s.length * 0.985; ) {
    rows.push(d);
    d += pitch(s.half[Math.floor(s.ringAt(d))]);
  }
  const ridge = grown(stage, RIDGE);
  const spikes: number[] = [];
  if (ridge > 0.02) {
    for (let d = 5 * R; d < s.length * 0.94; ) {
      spikes.push(d);
      d += 1.3 * R * Math.max(0.42, s.half[Math.floor(s.ringAt(d))] / R);
    }
  }

  // tail first, so that where the body crosses itself the head end is on top
  drawHair(pen, s, hair, "plume");
  const lines = new Ink();
  const fills = new Ink();
  const STEP = 15;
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
      while (spikes.length > 0 && spikes[spikes.length - 1] >= near) spikes.pop();
      continue;
    }
    for (const leg of LEGS) {
      const d = leg.at * s.length;
      if (d >= near && d < s.at(to)) drawLeg(pen, s, leg, stage, t);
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
      ctx.fillStyle = paper(0.94 * alpha);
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
      const p = s.perch(d);
      if (p.open < 0.03) continue;
      const long = pitch(p.half);
      const across = (angle: number) => p.half * Math.sin(clamp(angle, -Math.PI / 2, Math.PI / 2));
      const emerge = p.open * lerp(0.6, 1, smoothstep(2.6, 5.5, d / R));
      const lag = (d / s.length) * 0.5;
      const marked = grown(clamp(stage - lag, 0, 3), MARKED);
      const off = row % 2 ? 0.5 : 0;
      const waist = Math.abs((row % DIAMOND) - (DIAMOND - 1) / 2) / (DIAMOND / 2);
      for (let j = -4; j <= 4; j++) {
        const angle = (j + off) * SPAN;
        if (Math.abs(angle) > 1.5) continue;
        const a = across(angle - SPAN / 2);
        const b = across(angle + SPAN / 2);
        const tone = shade(p.tx, p.ty, angle) * emerge;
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

    // a ridge of flames down the back
    for (; spikes.length > 0 && spikes[spikes.length - 1] >= near; spikes.pop()) {
      const d = spikes[spikes.length - 1];
      const p = s.perch(d);
      const tall = ridge * p.open * smoothstep(5, 9, d / R);
      const size = Math.min(1, p.half / R) * R;
      if (tall < 0.05) continue;
      // each leans a little to the outside of the bend, as if swept by the air
      const ahead = s.perch(Math.max(0, d - 2 * R));
      const bend = clamp((ahead.tx * p.ty - ahead.ty * p.tx) * 0.7, -0.24, 0.24) + Math.sin(d * 0.9) * 0.07;
      ctx.beginPath();
      ctx.moveTo(...put(p, -0.5 * size, 0));
      ctx.bezierCurveTo(
        ...put(p, -0.2 * size, -0.3 * size),
        ...put(p, 0.5 * size, (bend * 0.4 - 0.24) * size),
        ...put(p, (0.6 + 1.05 * tall) * size, bend * size),
      );
      ctx.bezierCurveTo(
        ...put(p, 0.5 * size, (bend * 0.4 + 0.24) * size),
        ...put(p, -0.2 * size, 0.3 * size),
        ...put(p, -0.5 * size, 0),
      );
      ctx.closePath();
      ctx.fillStyle = paper(0.8 * tall);
      ctx.fill();
      ctx.fillStyle = ink(0.36 * tall);
      ctx.fill();
      ctx.strokeStyle = ink(0.62 * tall);
      ctx.lineWidth = fine * 0.9;
      ctx.stroke();
    }
  }

  drawHair(pen, s, hair, "mane");
  drawHead(pen, s, stage, t);
  drawHair(pen, s, hair, "whiskers");
};

/*
  How it finds its way over a page. Each of these tries one way at random and
  says how good it is; the serpent tries many, a few at a time, and takes the
  best.
*/

import { between, clamp, TAU } from "./math";
import type { Print } from "./plates";
import type { Quiet } from "./quiet";
import { STEP, type Line, type Look } from "./way";
import { bendAt, cut, humps, past, raise, wind, type Mark } from "./winding";

export type Ground = {
  w: number;
  h: number;
  /** drawn smaller on small screens */
  scale: number;
  /** half its width, px, its whole length, and how fast it goes, px/s */
  radius: number;
  length: number;
  pace: number;
  /** there is hardly any room without text, so it may pass behind some */
  tight: boolean;
  quiet: Quiet;
  /** 0..1, how new a spot is to it: low where it has just been */
  news: (x: number, y: number) => number;
  /** where it went under last, which way it was going, and px it has gone since */
  last: { x: number; y: number; heading: number; gap: number } | null;
};

export type Route = {
  line: Line;
  look: Look;
  /** the higher the better */
  score: number;
  /** what it starts and ends behind, and where that was; it moves with them */
  ends?: readonly End[];
};

type End = { print: () => Print; x: number; y: number };

/** Something it can go round: a cloud or a peak. */
export type Thing = {
  /** where it is by now */
  print: () => Print;
  /** the thick of it: its middle, and half its width and height, px */
  core: () => { x: number; y: number; a: number; b: number };
  /** how well it hides a spot, 0..1 */
  hides: (x: number, y: number) => number;
  /** seconds until it is gone */
  lasts: () => number;
};

/**
 * One long winding line across the page, that breaks through the surface
 * wherever there is room and goes back under before it gets to any text. It
 * can pass behind cards as it is.
 */
export const through = ({ w, h, scale, radius, tight, quiet, news, last }: Ground): Route | null => {
  // on from where it went under, more often than not
  const on = last && Math.random() < 0.7 ? last : null;
  const veer = on ? on.heading + between(-0.9, 0.9) : 0;
  const line = wind({
    x: on ? on.x + Math.cos(veer) * on.gap : between(0.02, 0.98) * w,
    y: on ? on.y + Math.sin(veer) * on.gap : between(0.04, 0.96) * h,
    heading: on ? veer + between(-0.9, 0.9) : between(-Math.PI, Math.PI),
    length: between(700, 1700) * scale,
    bend: between(-1.5, 1.5),
    swing: between(0.6, 1),
    wave: between(270, 370) * scale,
    phase: between(0, TAU),
  });
  const n = line.x.length;
  const pad = Math.round((90 * scale) / STEP);
  const free = (x: number, y: number) =>
    quiet.text(x, y) > radius + 7 || (tight && Math.min(x, y, w - x, h - y) > radius + 4);
  const open = line.x.map((x, i) => i > pad && i < n - pad && free(x, line.y[i]));
  const ups = humps(open, 170 * scale, [230 * scale, 400 * scale], [105 * scale, 170 * scale]);
  if (ups.length === 0) return null;
  let score = 0;
  let unseen = 0;
  for (let i = ups[0].from; i < ups[ups.length - 1].to; i += 4) {
    const x = line.x[i];
    const y = line.y[i];
    if (ups.some(({ from, to }) => i >= from && i < to) && quiet.behind(x, y) === 0) {
      score += 4 * STEP * (0.35 + 0.65 * news(x, y)) * (quiet.text(x, y) > radius + 7 ? 1 : 0.3);
      unseen = 0;
      continue;
    }
    // a long time out of sight and nobody knows where to look
    unseen += 4 * STEP;
    if (unseen > 260 * scale) score -= 4 * STEP * 0.55;
  }
  // enough is enough
  score = Math.min(score, 1150 * scale) + between(0, 120) * scale;
  if (on) score += Math.max(0, 420 * scale - ups[0].from * STEP);
  if (score < 150 * scale) return null;
  raise(line, ups, 46 * scale, 60);
  return {
    line: cut(line, ups[0].from - pad, ups[ups.length - 1].to + pad),
    look: { sheet: 1, soft: 9, shade: 1 },
    score,
  };
};

/**
 * Out from behind one thing, winding past one or two others, over this one
 * and under that, then round the end of the last and in behind it.
 */
export const around = (ground: Ground, things: readonly Thing[]): Route | null => {
  if (things.length === 0) return null;
  const { w, h, scale, radius, length, pace, tight, quiet, news, last } = ground;
  const under = -(radius + 12);
  const over = 22 * scale;
  const chain = [things[Math.floor(Math.random() * things.length)]];
  const count = 1 + Math.floor(Math.random() * 3);
  while (chain.length <= count) {
    const { x, y } = chain[chain.length - 1].core();
    const next = things.filter((it) => {
      const core = it.core();
      const far = Math.hypot(core.x - x, core.y - y);
      return !chain.includes(it) && far > 130 * scale && far < 560 * scale;
    });
    if (next.length === 0) break;
    chain.push(next[Math.floor(Math.random() * next.length)]);
  }
  // or round the one it is behind
  if (chain.length === 1) chain.push(chain[0]);
  const cores = chain.map((it) => it.core());
  const marks: Mark[] = [];
  let turn = Math.random() < 0.5 ? 1 : -1;

  const end = cores.length - 1;
  const alone = chain[0] === chain[end];
  const first = cores[0];
  const way = alone ? between(0, TAU) : Math.atan2(cores[1].y - first.y, cores[1].x - first.x);
  // it peeks out a little to one side of where it means to go
  const lean = way - turn * between(0.1, 0.8);
  for (const share of [-0.35, 0.2, 0.75, 1.2]) {
    marks.push([first.x + Math.cos(lean) * first.a * share, first.y + Math.sin(lean) * first.b * share, under]);
  }
  for (let i = 1; i <= end; i++) {
    const it = cores[i];
    const b = Math.max(it.b + radius * between(0.3, 1.1), 46 * scale);
    const a = clamp(it.a * between(0.55, 0.95) + radius, b, (b * b) / (40 * scale));
    const on = (angle: number, share: number, lift: number): Mark => [
      it.x + Math.cos(angle) * a * share,
      it.y + Math.sin(angle) * b * share,
      lift,
    ];
    const before = cores[i - 1];
    const after = cores[Math.min(end, i + 1)];
    const heading = alone ? way + Math.PI / 2 : Math.atan2(after.y - before.y, after.x - before.x);
    const side = heading - (turn * Math.PI) / 2;
    if (!alone) {
      // across the gap, winding if it is a long way
      const [sx, sy] = marks[marks.length - 1];
      const [ex, ey] = on(side - turn * 0.7, 1.1, 0);
      const far = Math.hypot(ex - sx, ey - sy);
      const swing = far > 210 * scale ? turn * between(0.04, 0.13) : 0;
      const parts = Math.max(1, Math.round(far / (85 * scale)) - 1);
      for (let p = 1; p <= parts; p++) {
        const t = p / (parts + 1);
        const off = swing * Math.sin(t * TAU);
        marks.push([sx + (ex - sx) * t - (ey - sy) * off, sy + (ey - sy) * t + (ex - sx) * off, over]);
      }
    }
    if (i < end) {
      const lift = Math.random() < 0.5 ? under : over;
      for (const angle of [-0.55, 0, 0.55]) marks.push(on(side + turn * angle, 1, lift));
      turn = -turn;
      continue;
    }
    // over the near side of it, round the end, and in behind
    const start = alone ? lean + turn * 0.5 : side - turn * 0.4;
    const round = between(3.3, 4.7);
    for (let angle = 0; angle <= round; angle += 0.42) {
      marks.push(on(start + turn * angle, 1, angle < round * 0.52 ? over : under));
    }
    const home = start + turn * round;
    marks.push(on(home + turn * 0.4, 0.8, under), on(home + turn * 0.7, 0.5, under), on(home + turn, 0.2, under));
  }
  // not worth a closer look if it runs over text
  let behind = 0;
  for (const [x, y, lift] of marks) if (lift > 0 && quiet.at(x, y) < radius) behind++;
  if (behind > 1 && !tight) return null;

  const line = past(marks);
  const { x, y, lift } = line;
  const n = x.length;
  // both have to be there for as long as it goes in or out behind them
  if (chain[0].lasts() < length / pace || chain[end].lasts() < (n * STEP + length) / pace) return null;
  let shown = 0;
  let turning = 0;
  let text = 0;
  let fresh = 0;
  let tries = 0;
  let bare = 0;
  let out = 0;
  for (let i = 0; i < n; i += 3) {
    let hidden = 0;
    if (lift[i] < 0) for (const it of chain) hidden = Math.max(hidden, it.hides(x[i], y[i]));
    const seen = 1 - hidden;
    if (i < 9 || i > n - 10) bare += seen;
    const bend = bendAt(line, i);
    if (seen > 0.5 && bend > 1 / (34 * scale)) return null;
    turning += seen * bend * 3 * STEP;
    shown += seen * 3 * STEP;
    if (quiet.at(x[i], y[i]) < radius + 5) text += seen * 3 * STEP;
    if (Math.min(x[i], y[i], w - x[i], h - y[i]) < radius) out += seen;
    fresh += news(x[i], y[i]);
    tries++;
  }
  if ((text > 40 * scale && !tight) || bare > 1 || out > 1) return null;
  return {
    line,
    look: { sheet: 0, soft: 8, shade: 1 },
    ends: [chain[0], chain[end]].map(({ print }) => ({ print, x: print().x, y: print().y })),
    score:
      Math.min(shown, 700 * scale) + Math.min(turning, 7) * 80 * scale + (fresh / tries) * 700 * scale -
      text * (tight ? 0.5 : 9) - bare * 200 * scale +
      // best on from where it is
      (last ? 260 * Math.max(0, 1 - Math.hypot(first.x - last.x, first.y - last.y) / (600 * scale)) * scale : 0) +
      between(0, 160) * scale,
  };
};

/* The two ways its back can show: an arch, and a turn round a cloud. */

import type { Shape } from "./arch";
import { TAU, clamp, lerp, smoothstep } from "./math";
import type { Plate, Print } from "./plates";

/** from one sway of the body to the next, px, and how far it sways */
const WAVE = 230;
const SWAY = 5;

export type Bow = {
  /** its middle, on the surface or the edge it comes from, px */
  x: number;
  y: number;
  /** the way it slides, radians, and how that turns, radians per px */
  heading: number;
  bend: number;
  /** px from its middle to where its centre line goes under */
  half: number;
  /** px it comes out, and px it lies under when it is down */
  tall: number;
  deep: number;
  /** which way is out: toward the reader for a surface, sideways for an edge */
  out: readonly [number, number, number];
  /** px/s its body slides */
  speed: number;
  behind: number;
  /** px above the surface, if the edge doesn't hide it by itself */
  above: (x: number, y: number, out: number) => number;
};

/** px from the middle of an arch to its ends, which go on below the surface for a while */
export const reachOf = (b: Bow) => b.half * Math.sqrt((b.tall + b.deep) / b.tall);

/** An arch: like an upside-down U seen from the side. */
export const bow = (b: Bow): Shape => {
  const phase = Math.random() * TAU;
  const reach = reachOf(b);
  const l = Math.hypot(...b.out);
  return (q, up, age, ring) => {
    const s = q * reach;
    const turn = b.heading + b.bend * s;
    let x: number;
    let y: number;
    if (Math.abs(b.bend) < 1e-5) {
      x = b.x + Math.cos(b.heading) * s;
      y = b.y + Math.sin(b.heading) * s;
    } else {
      x = b.x + (Math.sin(turn) - Math.sin(b.heading)) / b.bend;
      y = b.y - (Math.cos(turn) - Math.cos(b.heading)) / b.bend;
    }
    const sway = SWAY * Math.sin(((s - b.speed * age) / WAVE) * TAU + phase);
    const out = (b.tall + b.deep) * up * (1 - q * q) - b.deep;
    ring.fx = x - Math.sin(turn) * sway;
    ring.fy = y + Math.cos(turn) * sway;
    ring.x = ring.fx + b.out[0] * out;
    ring.y = ring.fy + b.out[1] * out;
    ring.z = b.out[2] * out;
    ring.lift = b.above(ring.x, ring.y, out);
    ring.behind = b.behind;
    ring.ox = b.out[0] / l;
    ring.oy = b.out[1] / l;
    ring.oz = b.out[2] / l;
  };
};

/** px between the body and the cloud it is wrapped round */
const LOOSE = 4;

/** a value out of a row of them that runs over -1..1 */
const read = (row: Float32Array, u: number) => {
  const at = clamp((u * 0.5 + 0.5) * row.length - 0.5, 0, row.length - 1.001);
  const i = Math.floor(at);
  return lerp(row[i], row[i + 1], at - i);
};

export type Turn = {
  /** the cloud, wherever it is by now */
  print: () => Print;
  plate: Plate;
  /** where across the cloud it passes in front, -1..1, and how far one whole turn takes it */
  u: number;
  step: number;
  /** 1 to go up the front, -1 to go down it */
  rise: 1 | -1;
  radius: number;
};

/** One turn of a coil: across the front of a cloud, and round behind it at both ends. */
export const turn = ({ print, plate, u, step, rise, radius }: Turn): Shape => (q, up, _age, ring) => {
  const p = print();
  const angle = Math.PI * (0.5 + q * 0.98);
  const c = Math.cos(angle) * rise;
  const s = Math.sin(angle);
  const at = u + (q * 0.49) * step;
  const top = read(plate.top, at) * p.halfH;
  const foot = read(plate.foot, at) * p.halfH;
  const tall = (foot - top) / 2 + radius + LOOSE;
  const dx = at * p.halfW;
  const dy = (top + foot) / 2 + c * tall * lerp(0.85, 1, up);
  const cos = Math.cos(p.tilt);
  const sin = Math.sin(p.tilt);
  ring.x = p.x + dx * cos - dy * sin;
  ring.y = p.y + dx * sin + dy * cos;
  ring.z = s * (tall * 0.45 + radius) * lerp(0.4, 1, up);
  // out of the cloud's face it comes middle first, then round its edges, and
  // it is gone again before the far side of them
  ring.lift = (up * 0.9 - Math.abs(q)) * 90;
  ring.behind = smoothstep(0.12, -0.12, s);
  ring.ox = -sin * c * 0.8;
  ring.oy = cos * c * 0.8;
  ring.oz = s;
};

/*
  What it looks like: a plain snake on the first page, a dragon on the last,
  and everything in between. All of it is made of the same smooth, round
  shapes, so that it stays one animal.
*/

import { clamp, lerp, smoothstep } from "./math";

/** half its width and its whole length, px, as a snake and as a dragon */
const RADIUS = [12.5, 15] as const;
const LENGTH = [900, 1250] as const;

/**
 * The outline of its head and neck from above: how far from the snout, and
 * half how wide, both in half-widths of the body.
 */
const SNAKE = [
  [0.4, 0.56], [0.85, 0.74], [1.45, 0.94], [2.15, 1.1], [2.9, 1.0], [3.8, 0.8], [5.4, 0.82], [9, 0.94], [14, 1],
] as const;
const DRAGON = [
  [0.42, 0.52], [1.1, 0.48], [1.9, 0.6], [2.65, 0.9], [3.35, 1.08], [4.2, 0.82], [5.8, 0.84], [10, 0.96], [15, 1],
] as const;

export type Figure = {
  /** 0 = snake, 1 = dragon */
  grown: number;
  /** half its width, px, and its length */
  radius: number;
  length: number;
};

/** @param stage 0..3, one for each page */
export const figureAt = (stage: number, scale: number): Figure => {
  const grown = clamp(stage / 3, 0, 1);
  return {
    grown,
    radius: lerp(...RADIUS, grown) * scale,
    length: lerp(...LENGTH, grown) * scale,
  };
};

/** Half how wide it is at a distance from the snout, px. */
export const widthAt = ({ grown, radius, length }: Figure, px: number) => {
  const at = px / radius;
  if (at <= 0 || px >= length) return 0;
  const near = lerp(SNAKE[0][0], DRAGON[0][0], grown);
  const nose = lerp(SNAKE[0][1], DRAGON[0][1], grown);
  let wide: number;
  if (at < near) {
    // the snout is round
    const out = 1 - at / near;
    wide = nose * Math.sqrt(1 - out * out);
  } else {
    let i = 0;
    const x = (k: number) => lerp(SNAKE[k][0], DRAGON[k][0], grown);
    const y = (k: number) => lerp(SNAKE[k][1], DRAGON[k][1], grown);
    const last = SNAKE.length - 1;
    while (i < last - 1 && at > x(i + 1)) i++;
    if (at >= x(last)) wide = 1;
    else {
      // smoothly through the points, without overshooting them
      const slope = (k: number) => {
        if (k <= 0) return 0;
        if (k >= last) return 0;
        const a = (y(k) - y(k - 1)) / (x(k) - x(k - 1));
        const b = (y(k + 1) - y(k)) / (x(k + 1) - x(k));
        return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
      };
      const d = x(i + 1) - x(i);
      const t = (at - x(i)) / d;
      const u = 1 - t;
      wide =
        y(i) * u * u * (1 + 2 * t) + slope(i) * d * t * u * u +
        y(i + 1) * t * t * (3 - 2 * t) - slope(i + 1) * d * t * t * u;
    }
  }
  // and it thins out toward the end of its tail
  const rest = clamp((px / length - 0.5) / 0.5, 0, 1);
  return radius * wide * Math.pow(1 - Math.pow(rest, 1.9), 0.85);
};

/** how far its horns and its whiskers have grown, 0..1 */
export const ornaments = (grown: number) => [
  smoothstep(-0.05, 1, grown) * (grown > 0 ? 1 : 0),
  smoothstep(0.34, 1, grown),
];
